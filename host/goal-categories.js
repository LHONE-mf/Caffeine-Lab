import { goalLimit } from '../src/budget.js';
import { methods } from '../src/catalog/coffee.js';
import { items } from '../src/catalog/items.js';
import { ordinal, observationWindow } from './statistics.js';

const catalogGroups = new Map(items.map(item=>[item.id,item.group]));
for (const method of [...methods,'instant']) catalogGroups.set('raw-'+method,'coffee');

// goalAtDayEnd(YYYYMMDD) supplies the historical target before the next
// local day. null means disabled, undefined means history is unavailable.
export function goalAndCategories(rows, options, {massKg,goalAtDayEnd}) {
  const {today,currentStart,observed} = observationWindow(rows,options);
  const start = Math.max(currentStart,observed);
  const totals = new Map();
  const categories = new Map();
  for (const row of rows) {
    const day = ordinal(row.day);
    if (day < start || day >= today) continue;
    totals.set(row.day,(totals.get(row.day) ?? 0)+row.mg);
    const category = catalogGroups.get(row.drinkId) ?? (row.source==='raw' ? 'coffee' : null);
    if (!categories.has(category)) categories.set(category,{category,recordedMg:0,entries:0});
    const group = categories.get(category);
    group.recordedMg += row.mg;
    group.entries++;
  }

  let eligibleDays=0, withinDays=0, noGoalDays=0;
  for (const [day,total] of totals) {
    const historical = goalAtDayEnd(day);
    const limit = historical===undefined ? undefined : goalLimit(historical,massKg,false).mg;
    if (limit===undefined) noGoalDays++;
    else {
      eligibleDays++;
      if (total <= limit) withinDays++;
    }
  }

  return {
    goal:{
      eligibleDays,withinDays,noGoalDays,
      emptyDays:Math.max(0,today-start)-totals.size,
      percent:eligibleDays ? 100*withinDays/eligibleDays : null
    },
    categories:Array.from(categories.values())
  };
}
