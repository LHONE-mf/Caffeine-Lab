import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { peak48 } from '../src/peak.js';
import { remainingRange } from '../src/range.js';
import { budgets } from '../src/budget.js';
import { timeToGoal, latestIntake } from '../src/timing.js';
import { HOUR } from '../src/kinetics.js';

const ref = JSON.parse(readFileSync(new URL('./fixtures/scenarios.json', import.meta.url)));
const d = {mg:100,lo:100,hi:100,at:0,absorptionHalfLifeMinutes:10,eliminationHalfLifeHours:5};

test('B12 M02 mixed global maximum vs independent Decimal ternary search', () => {
  const peak = peak48(ref.mixed.doses,0);
  assert.ok(Math.abs(peak.at/60000-ref.mixed.peakMinutes)<1/60000);
  assert.ok(Math.abs(peak.M-ref.mixed.M)<1e-8);
});

test('B12 M03 residual bounds and budgets vs independent Decimal', () => {
  const history=[{...d,mg:80,lo:60}];
  const r=remainingRange(history,5*HOUR);
  for (const [i,v] of [r.lo,r.mg,r.hi].entries()) {
    assert.ok(Math.abs(v-ref.ranges.residual[i])<1e-9);
  }
  const plan={history,day:history,dayGoal:null,sleepGoal:{value:75,unit:'mg'},at:0,
    sleepAt:5*HOUR,profile:{absorptionHalfLifeMinutes:3,eliminationHalfLifeHours:8}};
  assert.deepEqual([false,true].map(mode=>budgets(plan,mode).total.mg),ref.ranges.budget);
});

test('B12 M04 minute decisions vs exhaustive independent Decimal search', () => {
  const slow={...d,eliminationHalfLifeHours:24};
  const history=[{...slow,at:-260*HOUR},{...slow,mg:1,lo:1,hi:1}];
  assert.equal(timeToGoal(history,0,1,false).minutes,ref.firstMinute);
  assert.equal(latestIntake([],d,0,12*HOUR,25,false).at,ref.latestMinute*60000);
});
