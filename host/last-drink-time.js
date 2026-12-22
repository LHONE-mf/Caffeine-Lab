import { lastDrinkDays } from '../src/statistics/last-drink-time.js';
import { observationWindow, ordinal } from './statistics.js';

export function lastDrinkTime(rows, options) {
  const {today,currentStart,observed} = observationWindow(rows,options);
  const start = Math.max(currentStart,observed);
  const last = lastDrinkDays();
  for (const row of rows) {
    const day = ordinal(row.day);
    if (day >= start && day < today) last.include(row);
  }
  return last.finish();
}
