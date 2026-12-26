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

export function milestone(type,level,day,issued) {
  if ([7,30,90,365].indexOf(level)>=0 &&
      !issued.some(a=>a && a.type===type && a.level===level)) return {type,level,day};
}
