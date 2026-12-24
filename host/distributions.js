import { chartSeries } from '../src/statistics/chart.js';
import { intervalOf, rankedDrink, topFive } from '../src/statistics/drinks.js';
import { observationWindow, ordinal } from './statistics.js';

function counts() {
  return {recordedMg:0,entries:0};
}

function add(bin, row) {
  bin.recordedMg += row.mg;
  bin.entries++;
}

export function distributions(rows, options) {
  const bounds = observationWindow(rows,options);
  const {start:first,end,unit,points}=chartSeries(rows,bounds,options.period,options.month);
  const intervals = Array.from({length:6},(_,i)=>({startHour:4*i,...counts()}));
  const drinks = new Map();
  const unidentified = counts();
  const total = counts();
  for (const row of rows) {
    const index = ordinal(row.day);
    if (index<first || index>=end) continue;
    add(intervals[intervalOf(row)],row);
    add(total,row);
    const id = row.drinkId;
    if (rankedDrink(id)) {
      if (!drinks.has(id)) drinks.set(id,{drinkId:id,...counts()});
      add(drinks.get(id),row);
    } else add(unidentified,row);
  }
  return {
    observedDays:Math.max(0,end-first),total,intervals,
    series:{unit,points},
    byMg:topFive(Array.from(drinks.values()),'recordedMg'),byEntries:topFive(Array.from(drinks.values()),'entries'),unidentified
  };
}
