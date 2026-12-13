import {test} from 'node:test';
import assert from 'node:assert/strict';
import {home, daily, rebuildSummary, summaryAt} from '../../src/storage/summary.js';
import {add,undo} from '../../src/storage/journal.js';
import {sample,run,start,all} from '../../tools/journal-host.js';
import {sessionSummary} from '../../src/caffeine.js';
import {saveProfile,defaults} from '../../src/storage/settings.js';
import {HOUR} from '../../src/kinetics.js';

test('C11 exact transport matches direct P1 for mixed profiles, no startup scan',()=>{
  const files=new Map();
  const t=Date.UTC(2026,1,1);
  run(files,1,(db,done)=>{saveProfile(db,t+HOUR,{...defaults(),absorptionHalfLifeMinutes:3,eliminationHalfLifeHours:8});done();});
  for(let i=2;i<=85;i++) {
    const at=t+i*60000;
    run(files,i,(db,done)=>add(db,sample(i),at,0,at,done));
  }
  const history=all(files).value;
  const state=run(files,null,rebuildSummary).value;
  for(const hours of [2,3,5,12,23,48,96]) {
    const now=t+hours*HOUR;
    const direct=sessionSummary(history,t+Math.floor(hours/24)*24*HOUR,now);
    const s=start(files,null,(db,done)=>home(db,now,0,done));
    s.f.drain();
    const actual=s.result.value;
    assert.equal(s.f.calls.length,4);
    assert.deepEqual(actual,summaryAt(state,now,direct.today));
    assert.equal(actual.today,direct.today);
    assert.ok(Math.abs(actual.remaining-direct.remaining)<1e-8);
    assert.equal(actual.minutes,direct.goal.minutes??null);
  }
  run(files,86,undo);
  const after=run(files,null,(db,done)=>home(db,t+2*HOUR,0,done)).value;
  assert.equal(after.today,83*80);
});

test('C11 travel keeps day and UTC independent, bad page does not hide intact months',()=>{
  const files=new Map();
  const at=Date.UTC(2026,11,31,23,30);
  run(files,1,(db,done)=>add(db,sample(1),at,60,at,done));
  run(files,2,(db,done)=>add(db,sample(2),at,-60,at,done));
  assert.equal(run(files,null,(db,done)=>home(db,at,-60,done)).value.today,80);
  const day=(date)=>run(files,null,(db,done)=>daily(db,date,done)).value;
  assert.deepEqual(day(20270101),{mg:80,count:1});
  files.set('d1a','damaged');
  assert.throws(()=>day(20261231),/Damaged/);
  assert.deepEqual(day(20270101),{mg:80,count:1});
});
