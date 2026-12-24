import { calendarDay, ordinal } from '../storage/periods.js';

function chartBounds(currentStart, today, period, month) {
  if (month===undefined) return {start:currentStart,end:today,monthly:period==='year'};
  if (period!=='year' || !Number.isInteger(month) || month<1 || month>12) {
    throw new RangeError('Select a month of the current local year');
  }
  const year = Math.floor(calendarDay(currentStart)/10000);
  const start = ordinal(year*10000+month*100+1);
  const end = month===12 ? today : Math.min(today,ordinal(year*10000+(month+1)*100+1));
  return {start,end,monthly:false};
}

// Totals are grouped by their saved local dates. Missing observed dates are
// zero recorded mg. Unobserved months and today's unfinished day are blank.
export function chartSeries(rows, bounds, period, month) {
  const {start,end,monthly}=chartBounds(bounds.currentStart,bounds.today,period,month);
  const first=Math.max(start,bounds.observed);
  const points=[];
  const byKey=Object.create(null);
  function point(key,observedDays) {
    const value={key,observedDays,recordedMg:0,entries:0};
    points.push(value);
    byKey[key]=value;
    return value;
  }
  if (monthly) {
    const year=Math.floor(calendarDay(start)/10000);
    for(let i=1;i<=12;i++) point(year*100+i,0);
  }
  for(let day=first;day<end;day++) {
    const key=calendarDay(day);
    if (monthly) byKey[Math.floor(key/100)].observedDays++;
    else point(key,1);
  }
  for(let i=0;i<rows.length;i++) {
    const row=rows[i], day=ordinal(row.day);
    if(day<first || day>=end) continue;
    const value=byKey[monthly?Math.floor(row.day/100):row.day];
    value.recordedMg+=row.mg;
    value.entries+=row.entries === undefined ? 1 : row.entries;
  }
  return {start:first,end,unit:monthly?'month':'day',points};
}
