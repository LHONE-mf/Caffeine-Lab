import {budgets} from '../budget.js';
import {remainingRange} from '../range.js';
import {timeToGoal} from '../timing.js';
import {localDay} from '../storage/records.js';
import {nextSleep} from './sleep.js';

export function projection(history,at,profile,once,conservative,overview=false) {
  const {dayGoal,sleepGoal,massKg,sleep}=profile;
  const sleepAt=nextSleep(at,sleep,once);
  const date=localDay(at,-new Date(at).getTimezoneOffset());
  const day=history.filter(d=>d.day===date);
  let target=null;
  if (sleepGoal) {
    if (sleepGoal.unit==='mg') target=sleepGoal.value;
    else if (massKg!==null) target=sleepGoal.value*massKg;
  }
  const invalid=target!==null && target<1;
  const result=budgets({history,at,day,dayGoal,profile,massKg,sleepAt,
    sleepGoal:invalid?null:sleepGoal},conservative);
  if (invalid) {
    result.evening={reason:'minimum'};
    result.total=result.evening;
  }
  const range=sleepAt===null?null:remainingRange(history,sleepAt);
  if (overview) return {result,sleepAt,range};
  const time=target!==null && !invalid?timeToGoal(history,at,target,conservative):{reason:result.evening.reason};
  return {result,time,sleepAt,range};
}
