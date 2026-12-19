import { items } from '../src/catalog/items.js';
import { clock } from '../src/watch/time.js';
import { calendarDay, observationWindow, ordinal } from './statistics.js';

const catalogIds = new Set(items.map(item=>item.id));

function counts() {
  return {recordedMg:0,entries:0};
}

function add(bin, row) {
  bin.recordedMg += row.mg;
  bin.entries++;
}

function topFive(drinks, metric) {
  const ranked = Array.from(drinks.values()).sort((a,b)=>b[metric]-a[metric]);
  if (ranked.length<=5 || ranked[4][metric]!==ranked[5][metric]) {
    return {leaders:ranked.slice(0,5),cutoffTie:null};
  }
  const value = ranked[4][metric];
  const leaders = ranked.filter(row=>row[metric]>value);
  return {leaders,cutoffTie:{
    slots:5-leaders.length,
    candidates:ranked.filter(row=>row[metric]===value)
  }};
}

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

// The same dated points can feed bars and a line. No interpolation. Select
// a month (1–12) on the year view to get its daily points and distributions.
export function distributions(rows, options) {
  const {today,currentStart,observed} = observationWindow(rows,options);
  const {start,end,monthly} = chartBounds(currentStart,today,options.period,options.month);
  const first = Math.max(start,observed);
  const points = new Map();
  if (monthly) {
    const year = Math.floor(calendarDay(start)/10000);
    for (let month=1;month<=12;month++) {
      const key = year*100+month;
      points.set(key,{key,observedDays:0,...counts()});
    }
  }
  const keyOf = day=>monthly ? Math.floor(day/100) : day;
  for (let index=first;index<end;index++) {
    const key = keyOf(calendarDay(index));
    if (monthly) points.get(key).observedDays++;
    else points.set(key,{key,observedDays:1,...counts()});
  }

  const intervals = Array.from({length:6},(_,i)=>({startHour:4*i,...counts()}));
  const drinks = new Map();
  const unidentified = counts();
  const total = counts();
  for (const row of rows) {
    const index = ordinal(row.day);
    if (index<first || index>=end) continue;
    add(points.get(keyOf(row.day)),row);
    add(intervals[Math.floor(clock(row.at,row.offset).hour/4)],row);
    add(total,row);
    const id = row.drinkId;
    if (catalogIds.has(id) || /^user-[0-9]+$/.test(id)) {
      if (!drinks.has(id)) drinks.set(id,{drinkId:id,...counts()});
      add(drinks.get(id),row);
    } else add(unidentified,row);
  }
  return {
    observedDays:Math.max(0,end-first),total,intervals,
    series:{unit:monthly?'month':'day',points:Array.from(points.values())},
    byMg:topFive(drinks,'recordedMg'),byEntries:topFive(drinks,'entries'),unidentified
  };
}
