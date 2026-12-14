import { HOUR, doseState } from './kinetics.js';
import { finite } from './profile.js';

function sample(doses, at, before) {
  let M = 0;
  let slope = 0;
  for (let i = 0; i < doses.length; i++) {
    const d = doses[i];
    const state = doseState(d, at);
    if (before && d.at === at) continue;
    M += state.M;
    slope += Math.LN2 * (state.A * 60 / d.absorptionHalfLifeMinutes -
      state.M / d.eliminationHalfLifeHours);
  }
  return { at, M: finite(M, 'peak'), slope: finite(slope, 'slope') };
}

// Between doses M' is a sum of fast positive and slow negative exponentials.
// Every ka exceeds every ke. Multiplication by exp(ln(2)*t) therefore
// makes this derivative decreasing, so there is at most one interior peak.
export function peak48(doses, now) {
  return peakBetween(doses, now, finite(now, 'now') + 48 * HOUR);
}

export function peakBetween(doses, now, end, onPeak) {
  const cuts = [end];
  for (let i = 0; i < doses.length; i++) {
    const at = doses[i].at;
    if (at > now && at < end) cuts.push(at);
  }
  cuts.sort((a,b) => a - b);
  let left = sample(doses, now, false);
  let best = left;
  for (let i = 0; i < cuts.length; i++) {
    const stop = cuts[i];
    if (left.at === stop) continue;
    let right = sample(doses, stop, true);
    if (right.M > best.M) best = right;
    if (left.slope > 0 && right.slope < 0) {
      while (right.at - left.at > 1) {
        const mid = sample(doses, left.at + (right.at - left.at) / 2, false);
        if (mid.at === left.at || mid.at === right.at) break;
        if (mid.slope > 0) left = mid;
        else right = mid;
      }
      if (onPeak) onPeak(left.M > right.M ? left.at : right.at);
      if (left.M > best.M) best = left;
      if (right.M > best.M) best = right;
    }
    if (stop < end) left = sample(doses, stop, false);
  }
  return { at: best.at, M: best.M };
}
