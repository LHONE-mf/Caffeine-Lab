// Session-only product screen. The journal and local-date history follow in P2.
import { finite } from './profile.js';
import { storedDose } from './dose.js';
import { remainingRange } from './range.js';
import { timeToGoal } from './timing.js';

export function quickDose(mg, at) {
  const d = storedDose(mg);
  d.at = finite(at, 'at');
  d.absorptionHalfLifeMinutes = 10;
  d.eliminationHalfLifeHours = 5;
  return d;
}

export function sessionSummary(doses, start, now) {
  if (finite(start, 'start') > finite(now, 'now')) throw new RangeError('interval');
  let today = 0;
  for (let i = 0; i < doses.length; i++) {
    if (doses[i].at >= start) today += doses[i].mg;
  }
  const remaining = remainingRange(doses, now).mg;
  const goal = timeToGoal(doses, now, 25, false);
  return { today: finite(today, 'today'), remaining, goal };
}
