import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timeToGoal, latestIntake } from '../src/timing.js';
import { HOUR, doseState } from '../src/kinetics.js';

const d={mg:100,lo:100,hi:100,at:0,absorptionHalfLifeMinutes:10,eliminationHalfLifeHours:5};
const minute=60000;

test('B11 M01 and M04: no truncation near minute, integer or 48 hour boundaries', () => {
  assert.equal(timeToGoal([d],0,25,false).minutes,615);
  assert.equal(timeToGoal([d],0,100,false).minutes,0);
  assert.equal(timeToGoal([],0,1,true).minutes,0);
  const slow={...d,eliminationHalfLifeHours:24};
  assert.equal(timeToGoal([slow],0,1,false).reason,'over-48h');
  const boundary=doseState(slow,48*HOUR).R;
  assert.equal(timeToGoal([slow],0,boundary,false).minutes,2880);
  assert.equal(timeToGoal([slow],0,boundary-1e-10,false).reason,'over-48h');
  const exact=doseState(d,5*HOUR).R;
  assert.equal(timeToGoal([d],0,exact,false).minutes,300);
  assert.equal(timeToGoal([d],0,exact-1e-10,false).minutes,301);
  const old={...slow,at:-260*HOUR};
  assert.ok(doseState(old,0).R<0.1);
  assert.ok(timeToGoal([old,{...slow,mg:1,lo:1,hi:1}],0,1,false).minutes>1);
  assert.throws(() => timeToGoal([{...d,at:1}],0,25,false));
  assert.throws(() => timeToGoal([],0,0,false));
});

test('B11 absolute latest minute, no fit, sleep boundary and conservative mode', () => {
  const sleep=12*HOUR;
  assert.equal(latestIntake([],d,0,sleep,25,false).at,105*minute);
  assert.equal(latestIntake([],d,0,sleep,25,false).untilSleep,false);
  assert.equal(latestIntake([],d,0,HOUR,25,false).reason,'no-time');
  assert.equal(latestIntake([],d,0,sleep+1,100,false).at,sleep);
  assert.equal(latestIntake([],d,0,sleep,100,false).untilSleep,true);
  assert.equal(latestIntake([],d,0,50*HOUR,100,false).reason,'over-48h');
  const target=doseState(d,5*HOUR).R;
  assert.equal(latestIntake([],d,0,sleep,target,false).at,7*HOUR);
  assert.equal(latestIntake([],d,0,sleep,target-1e-10,false).at,7*HOUR-minute);
  const upper={...d,hi:200};
  assert.ok(timeToGoal([upper],0,25,true).minutes>615);
  assert.equal(latestIntake([],upper,0,sleep,25,true).reason,'no-time');
  const unknown={...d,hi:null};
  assert.equal(latestIntake([],unknown,0,sleep,25,true).reason,'unknown-upper');
  assert.equal(timeToGoal([unknown],0,25,true).reason,'unknown-upper');
  assert.equal(timeToGoal([unknown],60*HOUR,25,true).limited,true);
  assert.equal(latestIntake([unknown],d,0,sleep,25,true).reason,'unknown-upper');
});
