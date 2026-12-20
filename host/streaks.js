import { localDay } from '../src/storage/records.js';
import { ordinal } from './statistics.js';

const TYPES = ['daily','evening','regularity'];
const LEVELS = [7,30,90,365];

function within(goal) {
  return goal != null && Number.isFinite(goal.mg) && goal.mg >= 0 &&
    Number.isFinite(goal.limitMg) && goal.limitMg >= 0 && goal.mg <= goal.limitMg;
}

function awardKey(type, level) {
  return type+':'+level;
}

// Evaluate on open. Facts use saved local dates, and entries counts real
// registrations (including 0 mg). For daily, mg is the recorded daily sum;
// for evening, it is the resolved R at scheduled sleep. Each limitMg must be
// resolved for its historical context. Omit a goal when inputs are unknown.
export function streaksOnOpen(facts, {now,offset,awarded}) {
  const today = ordinal(localDay(now,offset));
  const finished = new Map();
  for (const fact of facts) {
    const day = ordinal(fact.day);
    if (day >= today) continue;
    if (finished.has(day)) throw new RangeError('Duplicate daily fact');
    finished.set(day,fact);
  }

  const issued = new Set(awarded.map(({type,level})=>awardKey(type,level)));
  const newAwards = [];
  let active = {daily:0,evening:0,regularity:0};
  let previous = null;
  for (const day of Array.from(finished.keys()).sort((a,b)=>a-b)) {
    if (previous!==null && day!==previous+1) active = {daily:0,evening:0,regularity:0};
    previous = day;
    const fact = finished.get(day);
    const hasEntries = Number.isInteger(fact.entries) && fact.entries > 0;
    for (const type of TYPES) {
      const qualified = hasEntries && (type==='regularity' || within(fact[type]));
      const level = active[type] = qualified ? active[type]+1 : 0;
      const key = awardKey(type,level);
      if (LEVELS.includes(level) && !issued.has(key)) {
        issued.add(key);
        newAwards.push({type,level,day:fact.day});
      }
    }
  }
  if (previous!==today-1) active = {daily:0,evening:0,regularity:0};
  return {active,newAwards};
}
