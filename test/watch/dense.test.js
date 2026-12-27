import test from 'node:test';
import assert from 'node:assert/strict';
import {fakeFile} from '../../tools/fake-file.js';
import {screen,tap} from '../../tools/watch-host.js';
import {longLog,now} from '../../tools/long-log.js';
import {all,run,sample} from '../../tools/journal-host.js';
import {add,edit,removeRecord} from '../../src/storage/journal.js';
import {defaults,saveProfile} from '../../src/storage/settings.js';
import {readForecast} from '../../src/watch/planning/graph.js';
import {comparison,dayWindow,point,series} from '../../src/forecast/series.js';
import {projection} from '../../src/forecast/plan.js';
import {simulate} from '../../src/forecast/simulation.js';
import {HOUR} from '../../src/kinetics.js';
import {remainingRange} from '../../src/range.js';
import {timeToGoal} from '../../src/timing.js';

process.env.TZ='America/New_York';

function snapshot(files) {
  return run(files,null,(db,done)=>readForecast(db,done,now)).value;
}

test('P7 entry: old rows count towards the limit for both graph and plan',()=>{
  for (const size of [128,129]) {
    const files=longLog(size);
    const f=fakeFile(new Map(files));
    const {later,clear}=f;
    let frame,lines=0;
    f.later=(fn,ms)=>{
      if (ms===100) return later(fn,ms);
      assert.equal(ms,250);
      frame=fn;
      return -1;
    };
    f.clear=id=>{if (id===-1) frame=null;else clear(id);};
    const p=screen(f,{now,language:'ru'});
    const ctx={fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){lines++;}};
    p.$refs={plot:{getContext:()=>ctx}};
    const rows=all(files).value;
    assert.equal(rows.filter(d=>d.at>=now-12*HOUR).length,1);
    assert.ok(series(rows,now,24,null,240));
    tap(f,p,12,9);
    if (size===128) {
      assert.equal(p.route,'graph');
      frame();
      assert.equal(lines,2);
      p.plotTap({globalX:289});
      const title=p.title;
      p.plotTap({globalX:150});
      assert.notEqual(p.title,title);
    } else {
      assert.equal(snapshot(files),null);
      assert.equal(p.route,'dense');
      assert.equal(lines,0);
    }
    tap(f,p,10,10);
    assert.equal(p.route,size===128?'plan':'dense');
    p.onDestroy();
    assert.ok(f.calls.every(c=>!c.write));
    assert.deepEqual(f.files,files);
  }
});

const slow={...defaults(),absorptionHalfLifeMinutes:60,eliminationHalfLifeHours:24};
const fast={...defaults(),absorptionHalfLifeMinutes:1,eliminationHalfLifeHours:2,
  sleepGoal:{unit:'mg',value:25},dayGoal:{unit:'mg',value:400},sleep:Array(7).fill(1320)};

test('P7 direct parity after reopen, edit and delete with carry and mixed profiles',()=>{
  const files=new Map();
  run(files,1,(db,done)=>{
    saveProfile(db,now-72*HOUR,slow);
    saveProfile(db,now-12*HOUR,fast);
    done();
  });
  for (let i=0;i<128;i++) {
    const at=i<96?now-50*HOUR:now-(128-i)*600000;
    const d={...sample(i+2,at),mg:2,lo:1,hi:i===0?null:3};
    run(files,i+2,(db,done)=>add(db,d,at,-300,now,done));
  }
  function check(size,unknown=false) {
    const before=new Map(files);
    const direct=all(files).value;
    const {rows}=snapshot(files);
    assert.equal(rows.length,size);
    assert.equal(remainingRange(rows,now).unknownUpper,unknown);
    assert.ok(point(rows,now).R>point(rows.slice(-32),now).R+40);
    for (const hours of [12,24,48]) {
      const chart=series(rows,now,hours,null,240);
      assert.ok(chart && chart.points.length<=128);
      assert.deepEqual(chart,series(direct,now,hours,null,240));
    }
    for (const upper of [false,true]) {
      assert.deepEqual(projection(rows,now,fast,null,upper),projection(direct,now,fast,null,upper));
      const drink={at:now+HOUR,mg:50,lo:40,hi:60};
      const model=history=>simulate(history,now,fast,drink,upper);
      const result=model(rows);
      assert.deepEqual(result,model(direct));
      const plot=history=>comparison(history,now,result.dose,result.sleepAt);
      assert.deepEqual(plot(rows),plot(direct));
    }
    assert.deepEqual(files,before);
  }
  check(128,true);
  const old=all(files).value[0];
  run(files,130,(db,done)=>edit(db,0,old.id,{...old,mg:9,hi:10},now,done));
  check(128);
  run(files,131,(db,done)=>removeRecord(db,0,old.id,done));
  check(127);
});

test('P7 independent point ceiling, DST windows and 48h simulation horizon',()=>{
  for (const [day,hours] of [[20250309,23],[20251102,25]]) {
    const {start,end}=dayWindow(day);
    assert.equal(end-start,hours*HOUR);
    const rows=Array.from({length:64},(_,i)=>sample(i+1,start+i*60000));
    assert.equal(series(rows,now,24,day,240),null);
    assert.ok(series(rows.map(d=>({...d,at:start})),now,24,day,240));
  }
  const model=at=>simulate([],now,fast,{at,mg:1,lo:1,hi:1},false);
  assert.equal(model(now+48*HOUR).forecast.reason,'over-48h');
  assert.equal(model(now+48*HOUR+1).reason,'over-48h');
});

test('Q9 merging identical historical doses can change minutes and exceed 0.01 mg',()=>{
  for (const mg of [80,1e13]) {
    const dose=n=>({...slow,at:now-48*HOUR,mg:n,lo:n,hi:n});
    const rows=Array(138).fill(dose(mg));
    const merged=[dose(138*mg)];
    const r=history=>remainingRange(history,now).mg;
    if (mg===80) {
      assert.equal(timeToGoal(rows,now,2880,false).minutes,1);
      assert.equal(timeToGoal(merged,now,2880,false).minutes,0);
      assert.notEqual(Math.floor(r(rows)),Math.floor(r(merged)));
    } else assert.ok(Math.abs(r(rows)-r(merged))>0.01);
  }
});

test('C5.9 equal central state and unknown total do not determine availability',()=>{
  const dose=mg=>({...slow,at:now-96*HOUR,mg,lo:0,hi:null});
  const split=remainingRange([dose(1),dose(1)],now);
  const combined=remainingRange([dose(2),dose(0)],now);
  assert.equal(split.mg,combined.mg);
  assert.equal(split.hi,combined.hi);
  assert.equal(split.limited,true);
  assert.equal(split.unknownUpper,false);
  assert.equal(combined.unknownUpper,true);
});
