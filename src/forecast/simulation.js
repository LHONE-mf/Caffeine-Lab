import {dayAssessment,forecast,goalLimit} from '../budget.js';
import {validateDose} from '../dose.js';
import {HOUR} from '../kinetics.js';
import {finite,validateProfile} from '../profile.js';
import {remainingRange} from '../range.js';
import {localDay,natural} from '../storage/records.js';
import {latestIntake} from '../timing.js';
import {nextSleep} from './sleep.js';

// The caller supplies one unregistered dose with explicit bounds, including
// null for unknowns. Keep its kinetics separate from all historical snapshots.
export function simulate(history,now,profile,drink,conservative,once=null) {
  finite(now,'now');
  validateProfile(profile);
  if (typeof conservative!=='boolean') throw new RangeError('mode');
  validateDose(drink);
  if (once!==null && (!natural(once) || once>=1440)) throw new RangeError('bedtime');
  const {at,mg,lo,hi}=drink;
  if (finite(at,'intake')<now) throw new RangeError('past intake');
  if (at>now+48*HOUR) return {reason:'over-48h'};
  const {absorptionHalfLifeMinutes,eliminationHalfLifeHours,massKg}=profile;
  const date=localDay(at,-new Date(at).getTimezoneOffset());
  const dose={at,mg,lo,hi,day:date,absorptionHalfLifeMinutes,eliminationHalfLifeHours};
  const day=[];
  for (let i=0;i<history.length;i++) {
    const d=history[i];
    if (finite(d.at,'dose.at')>now) throw new RangeError('future history');
    if (!natural(d.day)) throw new RangeError('dose.day');
    if (d.day===date) day.push(d);
  }
  day.push(dose);
  const daily=dayAssessment(day,goalLimit(profile.dayGoal,massKg,false),conservative);
  const sleepAt=nextSleep(at,profile.sleep,once);
  const goal=goalLimit(profile.sleepGoal,massKg,true);
  const result={dose,daily,sleepAt};
  if (sleepAt===null) {
    result.forecast={reason:'missing-sleep'};
    result.latest=goal.reason?goal:result.forecast;
    return result;
  }

  // C5.7: search from now, independently of the selected intake and day budget.
  result.latest=goal.reason?goal:latestIntake(history,dose,now,sleepAt,goal.mg,conservative);
  if (sleepAt>now+48*HOUR) {
    result.forecast={reason:'over-48h'};
    return result;
  }
  result.baseline=remainingRange(history,sleepAt);
  const value=forecast(history,dose,sleepAt);
  result.forecast=conservative && value.reason
    ? {central:value.mg,reason:value.reason}
    : {central:value.mg,mg:conservative?value.hi:value.mg,limited:conservative && value.limited};
  if (!goal.reason) result.warning=value.mg>goal.mg;
  return result;
}
