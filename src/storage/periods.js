import { instant, localDay } from './records.js';

const DAY_MS = 86400000;

// UTC here indexes calendar labels. It does not convert an intake to UTC days.
export function ordinal(day) {
  return instant({day,hour:0,minute:0,offset:0}) / DAY_MS;
}

export function calendarDay(index) {
  return localDay(index * DAY_MS,0);
}

function starts(today, period) {
  const date = new Date(today * DAY_MS);
  if (period === 'week') {
    const monday = today - (date.getUTCDay()+6)%7;
    return [monday-7,monday];
  }
  if (period === 'month') {
    date.setUTCDate(1);
    const current = date.getTime() / DAY_MS;
    date.setUTCMonth(date.getUTCMonth()-1);
    return [date.getTime()/DAY_MS,current];
  }
  if (period === 'year') {
    date.setUTCMonth(0,1);
    const current = date.getTime() / DAY_MS;
    date.setUTCFullYear(date.getUTCFullYear()-1);
    return [date.getTime()/DAY_MS,current];
  }
  throw new RangeError('Expected week, month or year');
}

function summarize(totals, start, end) {
  const days = Math.max(0,end-start);
  let recordedMg = 0, emptyDays = 0;
  for (let day=start; day<end; day++) {
    if (totals.has(day)) recordedMg += totals.get(day);
    else emptyDays++;
  }
  return {days,emptyDays,recordedMg,averageMg:days ? recordedMg/days : null};
}

export function periodBounds({now,offset,period}) {
  const today = ordinal(localDay(now,offset));
  const [previousStart,currentStart] = starts(today,period);
  return {today,previousStart,currentStart};
}

// Pass validated journal rows and the first-launch local YYYYMMDD (or the
// observation boundary after a clear). Rows can extend observation backwards.
export function observationWindow(rows, options) {
  const bounds = periodBounds(options);
  let firstDay = options.since;
  for (const row of rows) firstDay = Math.min(firstDay,row.day);
  return {...bounds,observed:ordinal(firstDay)};
}

export function completedDays(rows, options) {
  const {today,previousStart,currentStart,observed} = observationWindow(rows,options);
  const totals = new Map();
  for (const row of rows) {
    const day = ordinal(row.day);
    if (day >= previousStart && day < today) {
      totals.set(day,(totals.get(day) ?? 0)+row.mg);
    }
  }

  const current = summarize(totals,Math.max(currentStart,observed),today);
  // Align from the starts of the calendar periods and intersect the observed
  // ranges. A shorter previous month/year can leave unpaired current days.
  const first = Math.max(0,observed-previousStart);
  const end = Math.min(today-currentStart,currentStart-previousStart);
  if (first >= end) return {current,comparison:null};

  const matched = summarize(totals,currentStart+first,currentStart+end);
  const previous = summarize(totals,previousStart+first,previousStart+end);
  const changeMg = matched.averageMg-previous.averageMg;
  return {current,comparison:{
    current:matched,previous,changeMg,
    changePercent:previous.averageMg===0 ? null : 100*changeMg/previous.averageMg
  }};
}
