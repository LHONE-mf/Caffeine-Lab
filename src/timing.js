import { finite } from './profile.js';
import { validateDose } from './dose.js';
import { HOUR, unitState } from './kinetics.js';
import { remainingRange } from './range.js';

const MINUTE = 60000;

function baseline(history, now, at, target, conservative) {
  finite(now, 'now');
  if (finite(target, 'target') < 1) throw new RangeError('target');
  if (typeof conservative !== 'boolean') throw new RangeError('mode');
  for (let i = 0; i < history.length; i++) {
    if (history[i].at > now) throw new RangeError('future history');
  }
  const r = remainingRange(history, at);
  if (conservative && r.unknownUpper) return { reason: 'unknown-upper' };
  return { mg: conservative ? r.hi : r.mg, limited: conservative && r.limited };
}

// Search the actual display minutes. The first passing minute is the
// ceiling of the crossing, including exact equality at the boundary.
export function timeToGoal(history, now, target, conservative) {
  const start = baseline(history, now, now, target, conservative);
  if (start.reason) return start;
  if (start.mg <= target) return { minutes: 0, limited: start.limited };
  function reached(minutes) {
    const r = remainingRange(history, now + minutes * MINUTE);
    return (conservative ? r.hi : r.mg) <= target;
  }
  let low = 0;
  let high = 48 * 60;
  if (!reached(high)) return { reason: 'over-48h', limited: start.limited };
  while (high - low > 1) {
    const mid = Math.floor((high + low) / 2);
    if (reached(mid)) high = mid;
    else low = mid;
  }
  return { minutes: high, limited: start.limited };
}

// The daily constraint is independent. A drink here is a dose and profile
// without a timestamp. Search absolute clock minutes, not elapsed minutes.
export function latestIntake(history, drink, now, sleepAt, target, conservative) {
  validateDose(drink);
  const base = baseline(history, now, sleepAt, target, conservative);
  if (sleepAt < now) throw new RangeError('past sleep');
  if (base.reason) return base;
  if (conservative && drink.hi === null) return { reason: 'unknown-upper' };
  const mg = conservative ? drink.hi : drink.mg;
  function fits(at) {
    const extra = mg * unitState(drink, sleepAt - at).R;
    return finite(base.mg + extra, 'forecast') <= target;
  }
  if (!fits(now)) return { reason: 'no-time', limited: base.limited };
  const end = Math.min(sleepAt, now + 48 * HOUR);
  if (end === now && sleepAt > now) throw new RangeError('clock precision');
  let low = Math.floor(now / MINUTE);
  let high = Math.floor(end / MINUTE);
  if (fits(end)) {
    if (end < sleepAt) return { reason: 'over-48h', limited: base.limited };
    return { at: high * MINUTE, untilSleep: true, limited: base.limited };
  }
  while (high > low) {
    const mid = low + Math.ceil((high - low) / 2);
    if (mid <= low) throw new RangeError('clock precision');
    if (fits(mid * MINUTE)) low = mid;
    else high = mid - 1;
  }
  return { at: low * MINUTE, untilSleep: false, limited: base.limited };
}
