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
