import { clock } from '../src/watch/time.js';
import { observationWindow, ordinal } from './statistics.js';

const MINUTES_PER_DAY = 1440;
const RADIANS_PER_MINUTE = 2*Math.PI/MINUTES_PER_DAY;

// One equal-weight sample per observed, completed local day with a record.
// Use the journal's time order, with the larger id resolving equal timestamps.
export function lastDrinkTime(rows, options) {
  const {today,currentStart,observed} = observationWindow(rows,options);
  const start = Math.max(currentStart,observed);
  const last = new Map();
  for (const row of rows) {
    const day = ordinal(row.day);
    if (day < start || day >= today) continue;
    const previous = last.get(day);
    if (!previous || row.at > previous.at || (row.at === previous.at && row.id > previous.id)) {
      last.set(day,row);
    }
  }

  const days = last.size;
  if (!days) return {days,minute:null,resultantLength:null};
  let sin = 0, cos = 0, minute = 0;
  for (const row of last.values()) {
    const time = clock(row.at,row.offset);
    minute = time.hour*60 + time.minute;
    const angle = minute * RADIANS_PER_MINUTE;
    sin += Math.sin(angle);
    cos += Math.cos(angle);
  }
  if (days===1) return {days,minute,resultantLength:1};

  const resultantLength = Math.hypot(sin/days,cos/days);
  if (resultantLength < 0.1) return {days,minute:null,resultantLength};
  // Keep the fractional circular minute for a future display policy.
  minute = (Math.atan2(sin,cos)/RADIANS_PER_MINUTE + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  return {days,minute,resultantLength};
}
