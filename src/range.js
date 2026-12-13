import { finite } from './profile.js';
import { validateDose } from './dose.js';
import { unitState } from './kinetics.js';

// Display endpoints use the central contribution for a missing bound.
// A consumer must consult unknownUpper before using hi for a decision.
export function remainingRange(doses, at) {
  finite(at, 'at');
  let lo = 0;
  let mg = 0;
  let hi = 0;
  let incomplete = false;
  let unknownUpper = false;
  let limited = false;
  for (let i = 0; i < doses.length; i++) {
    const d = doses[i];
    validateDose(d);
    const g = unitState(d, at - finite(d.at, 'dose.at')).R;
    if (at < d.at) continue;
    const central = g * d.mg;
    mg += central;
    lo += d.lo === null ? central : g * d.lo;
    hi += d.hi === null ? central : g * d.hi;
    if (d.lo === null || d.hi === null) incomplete = true;
    if (d.hi === null) {
      if (central < 0.1) limited = true;
      else unknownUpper = true;
    }
  }
  finite(hi, 'range');
  return { lo, mg, hi, incomplete, unknownUpper, limited };
}
