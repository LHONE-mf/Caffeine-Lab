import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {simulate} from '../../src/forecast/simulation.js';
import {defaults} from '../../src/storage/settings.js';
import {HOUR,totalState} from '../../src/kinetics.js';

const ref=JSON.parse(readFileSync(new URL('../fixtures/scenarios.json',import.meta.url)));
const minute=60000;
const goal=value=>({unit:'mg',value});
const fixed=(at,mg)=>({at,mg,lo:mg,hi:mg});
const profile={...defaults(),dayGoal:goal(200),sleepGoal:goal(25)};
const noon=new Date(2026,11,14,12).getTime();

test('F06 M04 absolute latest minute independent of selected intake and day cap',()=>{
  const now=new Date(2026,11,14,0).getTime();
  const drink=fixed(now+2*HOUR,100);
  const p={...profile,dayGoal:goal(50),sleepGoal:{unit:'mg/kg',value:0.5},massKg:50};
  const r=simulate([],now,p,drink,false,720);
  assert.equal(r.latest.at,now+ref.latestMinute*minute);
  assert.equal(r.daily.budget.excess,50);
  assert.equal(r.warning,true);
  assert.equal(r.forecast.mg,totalState([r.dose],r.sleepAt).R);
  assert.equal(r.baseline.mg,0);
  assert.deepEqual(simulate([],now,profile,drink,false,720).latest,r.latest);
});

test('F06 optional goals and missing sleep never fabricate a cutoff',()=>{
  const drink=fixed(noon,10);
  const run=p=>simulate([],noon,p,drink,false,1380);
  const off=run(defaults());
  assert.deepEqual(off.latest,{reason:'disabled'});
  assert.equal(off.daily.budget.reason,'disabled');
  assert.ok(off.forecast.mg>0);
  const relative={...profile,sleepGoal:{unit:'mg/kg',value:0.01}};
  assert.deepEqual(run(relative).latest,{reason:'missing-mass'});
  assert.deepEqual(run({...relative,massKg:50}).latest,{reason:'minimum'});
  const none=simulate([],noon,profile,drink,false);
  assert.deepEqual(none.latest,{reason:'missing-sleep'});
  assert.deepEqual(none.forecast,{reason:'missing-sleep'});
  assert.equal(none.daily.budget.mg,190);
});

test('F06 Q3 unknown simulated upper stays unavailable even at a tiny contribution',()=>{
  const drink={...fixed(noon,0.01),hi:null};
  const basic=simulate([],noon,profile,drink,false,1380);
  const upper=simulate([],noon,profile,drink,true,1380);
  assert.ok(basic.forecast.mg>0);
  assert.deepEqual(upper.forecast,{central:basic.forecast.mg,reason:'unknown-upper'});
  assert.deepEqual(upper.latest,{reason:'unknown-upper'});
  assert.equal(upper.daily.upper,null);
  assert.equal(upper.daily.budget.reason,'unknown-upper');
  assert.equal(upper.warning,false);
});

test('F06 conservative estimate does not change central warnings or historical kinetics',()=>{
  const row=Object.freeze({...fixed(noon-HOUR,1),day:20261214,
    absorptionHalfLifeMinutes:20,eliminationHalfLifeHours:8});
  const history=Object.freeze([row]);
  const drink=Object.freeze({...fixed(noon,80),hi:180});
  const p=Object.freeze({...profile,dayGoal:goal(100),sleep:Object.freeze(Array(7).fill(1380))});
  const r=simulate(history,noon,p,drink,true);
  assert.equal(r.latest.reason,'no-time');
  assert.ok(r.forecast.mg>25 && r.forecast.central<25);
  assert.equal(r.warning,false);
  assert.equal(r.daily.budget.warning,false);
  assert.equal(r.daily.budget.excess,81);
  assert.ok(Math.abs(r.forecast.central-totalState([row,r.dose],r.sleepAt).R)<1e-10);
  assert.deepEqual(simulate(history,noon,p,drink,true),r);
  assert.equal(history.length,1);
});

test('F06 next sleep after proposed dose, stored local dates across travel',()=>{
  const old=process.env.TZ;
  try {
    process.env.TZ='Asia/Tokyo';
    const now=Date.UTC(2026,11,14,13);
    const at=now+3*HOUR;
    const history=[{...profile,...fixed(now,60),day:20261214},
      {...profile,...fixed(now,10),day:20261215}];
    const p={...profile,sleep:[1380,120,null,null,null,null,null]};
    const r=simulate(history,now,p,fixed(at,80),false);
    assert.equal(r.dose.day,20261215);
    assert.equal(r.daily.mg,90);
    assert.equal(r.daily.budget.mg,110);
    assert.equal(r.sleepAt,at+HOUR);
    assert.ok(r.baseline.mg>10);
  } finally {if(old) process.env.TZ=old;else delete process.env.TZ;}
});

test('F06 48h boundary, until sleep, no solution, past and invalid inputs',()=>{
  const drink=fixed(noon,25);
  const p={...profile,sleep:[null,null,720,null,null,null,null]};
  const boundary=simulate([],noon,p,drink,false);
  assert.equal(boundary.latest.at,noon+48*HOUR);
  assert.equal(boundary.latest.untilSleep,true);
  assert.ok(boundary.forecast.mg>0);
  const later=simulate([],noon,{...p,sleep:[null,null,721,null,null,null,null]},drink,false);
  assert.deepEqual(later.forecast,{reason:'over-48h'});
  assert.deepEqual(later.latest,{reason:'over-48h',limited:false});
  assert.equal(later.daily.mg,25);
  assert.deepEqual(simulate([],noon,p,fixed(noon+48*HOUR+1,1),false),{reason:'over-48h'});
  assert.deepEqual(simulate([],noon,p,fixed(noon,100),false,780).latest,{reason:'no-time',limited:false});
  assert.throws(()=>simulate([],noon,p,fixed(noon-1,1),false));
  assert.throws(()=>simulate([{...drink,at:noon+1}],noon,p,drink,false),/future history/);
  assert.throws(()=>simulate([],noon,p,{...drink,hi:3},true));
  assert.throws(()=>simulate([],noon,p,drink,false,1440));
});

test('F06 C5.9 limits a historical unknown, never the day sum',()=>{
  const past={...profile,...fixed(noon,0.1),hi:null,day:20261214};
  const r=simulate([past],noon,profile,fixed(noon,10),true,1380);
  assert.equal(r.latest.limited,true);
  assert.equal(r.forecast.limited,true);
  assert.equal(r.daily.budget.reason,'unknown-upper');
  const unknown=simulate([{...past,mg:100}],noon,profile,fixed(noon,10),true,1380);
  assert.equal(unknown.latest.reason,'unknown-upper');
  assert.equal(unknown.forecast.reason,'unknown-upper');
  assert.ok(unknown.forecast.central>0);
});
