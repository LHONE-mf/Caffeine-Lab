import { goalLimit } from '../budget.js';

// Feed one completed, recorded day at a time. A non-period day can
// contribute to a streak without changing the displayed denominator.
export function dailyGoals(emptyDays,mass) {
  let eligibleDays=0, withinDays=0, noGoalDays=0;
  function include(total,goal,inPeriod) {
    const limit=goal && goalLimit(goal,mass,false).mg;
    const met=limit!=null && total<=limit;
    if (inPeriod) {
      if (limit==null) noGoalDays++;
      else eligibleDays++;
      if (met) withinDays++;
    }
    return met;
  }
  function finish() {
    return {eligibleDays,withinDays,noGoalDays,emptyDays,
      percent:eligibleDays ? 100*withinDays/eligibleDays : null};
  }
  return {include,finish};
}

export const levels=[7,30,90,365];

export function milestone(type,level,day,issued) {
  if (levels.indexOf(level)>=0 &&
      !issued.some(a=>a && a.type===type && a.level===level)) return {type,level,day};
}

export function awardScan(first,issued) {
  let previous, daily=0, regularity=0;
  return (row,day)=>{
    if (day!==previous+1) daily=regularity=0;
    previous=day;
    regularity++;
    daily=row.met?daily+1:0;
    if (day<first) return;
    const log=milestone('regularity',regularity,row.day,issued);
    if (log) issued.push(log);
    const goal=milestone('daily',daily,row.day,issued);
    if (goal) issued.push(goal);
  };
}
