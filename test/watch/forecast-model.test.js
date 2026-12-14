import test from 'node:test';
import assert from 'node:assert/strict';
import {HOUR,totalState} from '../../src/kinetics.js';
import {remainingRange} from '../../src/range.js';
import {series,dayWindow} from '../../src/forecast/series.js';
import {defaults} from '../../src/storage/settings.js';

const cup={...defaults(),at:0,mg:100,lo:100,hi:100};
test('F01 centered windows, simultaneous doses, bounds and M01 peak',()=>{
  const rows=[cup,{...cup,mg:20,lo:null,hi:30}];
  for (const hours of [12,24,48]) {
    const s=series(rows,0,hours,null,256);
    assert.equal(s.end,-s.start);
    assert.equal(s.end-s.start,hours*HOUR);
    assert.deepEqual(s.points.filter(p=>p.at===0).map(p=>[p.R,p.M,p.hi,p.incomplete]),[[0,0,0,false],[120,0,130,true]]);
    assert.ok(Math.abs(s.peak.at/60000-50.760937196)<0.001);
    assert.ok(s.points.some(p=>Math.abs(p.at-s.peak.at)<2));
    for (const p of s.points) {
      if (p.at===0) continue;
      assert.equal(p.M,totalState(rows,p.at).M);
      assert.equal(p.hi,remainingRange(rows,p.at).hi);
    }
  }
});
test('F01 local day is half-open and follows timezone transitions',()=>{
  const prev=process.env.TZ;
  try {
    process.env.TZ='America/New_York';
    for (const [day,n] of [[20260308,23],[20261101,25]]) {
      const {start,end}=dayWindow(day);
      assert.equal(end-start,n*HOUR);
      const points=series([{...cup,at:start},{...cup,at:end}],end,24,day,240).points;
      assert.equal(points[1].R,100);
      assert.ok(points.at(-1).R<10);
    }
  } finally {if(prev) process.env.TZ=prev;else delete process.env.TZ;}
});

import {paint,frames} from '../../src/watch/planning/plot.js';
test('F02 bounded R/M paths, dashed future and optional R bounds',()=>{
  const paths=[];
  const ctx={fillRect(){},beginPath(){paths.push([]);},stroke(){},
    moveTo(x,y){paths.at(-1).push(['move',x,y]);},lineTo(x,y){paths.at(-1).push(['line',x,y]);}};
  paint(ctx,series([cup],0,12,null,240),0,true);
  assert.equal(paths.length,4);
  for (const path of paths) {
    assert.ok(path.length<=128);
    assert.ok(path.slice(1).filter(p=>p[1]<=128).every(p=>p[0]==='line'));
    assert.ok(path.some(p=>p[1]>128 && p[0]==='move'));
  }
  const jump=paths[2].filter(p=>p[1]===128);
  assert.equal(jump.length,2);
  assert.notEqual(jump[0][2],jump[1][2]);
  assert.deepEqual(paths[3].filter(p=>p[1]===128).map(p=>p[2]),[121,121]);
});
test('F02 no periodic timer, coalesce input and cancel on exit',()=>{
  let t=10,pending,delay,drawn=0;
  const f=frames((fn,ms)=>{assert.ok(!pending);pending=fn;delay=ms;return 1;},()=>{pending=null;},()=>t);
  const draw=()=>drawn++;
  f.request(()=>assert.fail("stale cursor"));f.request(draw);
  assert.equal(delay,250);
  t+=250;pending();pending=null;
  t+=10;f.request(draw);
  assert.equal(delay,240);
  f.cancel();assert.equal(pending,null);
  assert.equal(drawn,1);
});

import {nextSleep,parseSleep} from '../../src/forecast/sleep.js';
test('F04 weekday of actual bedtime, one-off, post-bed intake and zone change',()=>{
  const prev=process.env.TZ;
  try {
    process.env.TZ='UTC';
    const week=defaults().sleep;
    const sun=Date.UTC(2026,11,13,23,30);
    assert.equal(nextSleep(sun,week,null),null);
    week[0]=0;
    assert.equal(nextSleep(sun,week,null),sun+HOUR/2);
    assert.equal(nextSleep(sun+HOUR,week,null),Date.UTC(2026,11,21));
    assert.equal(nextSleep(sun,week,parseSleep(130)),sun+2*HOUR);
    assert.equal(week[0],0);
    assert.throws(()=>parseSleep(2360));
    process.env.TZ='Asia/Tokyo';
    assert.equal(nextSleep(sun,week,null),sun+159.5*HOUR);
    process.env.TZ='America/New_York';
    assert.equal(nextSleep(Date.UTC(2026,2,8,5),week,150),null);
  } finally {if(prev) process.env.TZ=prev;else delete process.env.TZ;}
});

import {projection} from '../../src/forecast/plan.js';
import {localDay} from '../../src/storage/records.js';
test('F05 Q1 partial, Q2 exact, unknown upper, no sleep and M01 minute',()=>{
  const now=new Date(2026,1,1,12).getTime();
  const fixed={...cup,at:now,day:localDay(now,-new Date(now).getTimezoneOffset())};
  const p={...defaults(),dayGoal:{value:200,unit:'mg'},sleepGoal:{value:25,unit:'mg'}};
  const run=(d,once,upper)=>projection([d],now,p,once,upper);
  const missing=run(fixed,null,false);
  assert.equal(missing.result.day.mg,100);
  assert.equal(missing.result.total.reason,'missing-sleep');
  assert.equal(missing.time.minutes,615);
  const plan=run(fixed,17*60,false);
  assert.ok(Math.abs(plan.range.mg-51.724137928)<0.00001);
  assert.equal(plan.result.total.mg,0);
  assert.equal(plan.result.evening.warning,true);
  const unknown=run({...fixed,hi:null},17*60,true);
  assert.equal(unknown.result.total.reason,'unknown-upper');
  assert.equal(unknown.time.reason,'unknown-upper');
  assert.equal(unknown.range.mg,plan.range.mg);
  p.sleepGoal=null;
  assert.equal(run(fixed,null,true).result.total.mg,100);
  p.sleepGoal={value:0.01,unit:'mg/kg'};
  assert.equal(run(fixed,900,true).result.total.reason,'missing-mass');
  p.massKg=50;
  assert.equal(run(fixed,900,true).result.total.reason,'minimum');
});

test('F01 high density keeps every edge or reports overflow',()=>{
  const rows=Array.from({length:64},(_,i)=>({...cup,at:-i*60000}));
  assert.equal(series(rows,0,24,null,240),null);
  const sparse=series(rows.slice(0,40),0,24,null,240);
  assert.ok(sparse.points.length<=128);
  assert.equal(sparse.points.filter(p=>p.dose>0).length,40);
});

import {comparison} from '../../src/forecast/series.js';
test('F06 compare central R before and after a drink, including both endpoints',()=>{
  for (const delay of [0,0.5,12,48]) {
    const extra={...cup,at:delay*HOUR,mg:80,lo:null,hi:null};
    const s=comparison([cup],0,extra,delay<12?12*HOUR:null);
    assert.ok(s.points.length<=128);
    assert.equal(s.points[0].at,0);
    assert.equal(s.points.at(-1).at,s.end);
    const jump=s.points.filter(p=>p.at===extra.at);
    assert.equal(jump.length,2);
    assert.equal(jump[0].base,jump[0].R);
    assert.ok(Math.abs(jump[1].R-jump[1].base-80)<1e-8);
    for (const p of s.points) {
      if (p===jump[0]) continue;
      assert.ok(Math.abs(totalState([cup,extra],p.at).R-p.R)<1e-8);
    }
  }
});
