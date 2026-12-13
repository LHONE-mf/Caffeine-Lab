import { finite } from './profile.js';

export function directMg(value) {
  if (finite(value, 'mg') < 0) throw new RangeError('mg');
  return value;
}

export function portionMg(count, mgPerPortion) {
  return directMg(directMg(count) * directMg(mgPerPortion));
}

export function volumeMg(ml, mgPer100ml) {
  return portionMg(directMg(ml) / 100, mgPer100ml);
}

export function validateDose(dose) {
  const mg = directMg(dose.mg);
  if (dose.lo !== null && directMg(dose.lo) > mg) throw new RangeError('lo');
  if (dose.hi !== null && directMg(dose.hi) < mg) throw new RangeError('hi');
}

// Omitted bounds mean a fixed manual dose. Estimates must supply both
// endpoints explicitly, using null for either unknown endpoint.
export function storedDose(mg, bounds) {
  if (bounds === undefined) {
    const fixed = Math.round(directMg(mg));
    return { mg: fixed, lo: fixed, hi: fixed };
  }
  validateDose({ mg, lo: bounds.lo, hi: bounds.hi });
  return {
    mg: Math.round(mg),
    lo: bounds.lo === null ? null : Math.floor(bounds.lo),
    hi: bounds.hi === null ? null : Math.ceil(bounds.hi)
  };
}
