import { test } from 'node:test';
import assert from 'node:assert/strict';
import { budgets, forecast } from '../src/budget.js';
import { HOUR } from '../src/kinetics.js';

const d = {mg:80,lo:60,hi:100,at:0,absorptionHalfLifeMinutes:10,eliminationHalfLifeHours:5};
const goal = value => ({value,unit:'mg'});
const relative = {value:1,unit:'mg/kg'};
const plan = { day:[d], history:[d], at:0, sleepAt:0, profile:d,
  dayGoal:goal(200), sleepGoal:goal(150), massKg:null };

test('B10 Q1 all nine combinations of disabled, available, missing mass', () => {
  const targets = [null,goal(200),relative];
  for (const dayGoal of targets) for (const sleepGoal of targets) {
    const {day,evening,total} = budgets({...plan,dayGoal,sleepGoal},false);
    for (const [g,result] of [[dayGoal,day],[sleepGoal,evening]]) {
      if (g===null) assert.equal(result.reason,'disabled');
      else if (g===relative) assert.equal(result.reason,'missing-mass');
      else assert.equal(result.mg,120);
    }
    if (dayGoal===relative || sleepGoal===relative) assert.equal(total.reason,'missing-mass');
    else if (!dayGoal && !sleepGoal) assert.equal(total.reason,'disabled');
    else assert.equal(total.mg,120);
  }
  assert.equal(budgets({...plan,sleepAt:null},false).total.reason,'missing-sleep');
  assert.equal(budgets({...plan,massKg:90,sleepGoal:relative},false).total.mg,10);
  assert.throws(() => budgets({...plan,sleepGoal:goal(0.99)},false));
  assert.throws(() => budgets({...plan,sleepAt:-1},true));
});

test('B10 C5 sleep budget uses the NEW profile, floor, excess and central warning', () => {
  const next = {...plan,sleepAt:5*HOUR,sleepGoal:goal(25),history:[]};
  assert.equal(budgets(next,false).total.mg,48);
  assert.equal(budgets({...next,profile:{...d,eliminationHalfLifeHours:2}},false).total.mg,120);
  const result=budgets({...plan,sleepGoal:goal(90)},true);
  assert.equal(result.evening.mg,0);
  assert.equal(result.evening.excess,10);
  assert.equal(result.evening.warning,false);
  assert.equal(budgets({...plan,dayGoal:goal(79.9)},false).day.warning,true);
  assert.equal(budgets({...plan,dayGoal:goal(80.999999)},false).day.mg,0);
});

test('B10 Q3 and M03: 60–100 crosses 80, missing upper never becomes guaranteed', () => {
  const unknown = {...d,hi:null};
  const known = forecast([],d,0);
  assert.ok(known.mg<=80 && known.hi>80);
  assert.deepEqual(forecast([],unknown,0),{mg:80,reason:'unknown-upper'});
  assert.equal(forecast([],unknown,60*HOUR).reason,'unknown-upper');
  const p={...plan,day:[unknown],history:[unknown]};
  assert.equal(budgets(p,true).total.reason,'unknown-upper');
  assert.equal(budgets(p,false).total.mg,70);
  const old=budgets({...p,sleepAt:60*HOUR,at:60*HOUR},true);
  assert.equal(old.day.reason,'unknown-upper');
  assert.equal(old.evening.limited,true);
  assert.equal(old.total.reason,'unknown-upper');
  assert.equal(budgets({...plan,day:[{...unknown,mg:0,lo:0}]},true).day.reason,'unknown-upper');
});

test('B12 invalid future history cannot silently alter a budget', () => {
  assert.throws(() => budgets({...plan,history:[{...d,at:1}]},false),/future history/);
});
