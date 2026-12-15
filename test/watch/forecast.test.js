import test from 'node:test';
import assert from 'node:assert/strict';
import {surface} from '../../src/watch/surface.js';
import {graphScreen,mg} from '../../src/watch/planning/graph.js';
import {defaults} from '../../src/storage/settings.js';

test('F03 globalX, crown, historical mass and vd, cancel pending frame',()=>{
  let fn,focus=false,lines=0;
  const ctx={fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){lines++;}};
  const page={$refs:{plot:{getContext:()=>ctx},knob:{rotation:o=>{focus=o.focus;}}}};
  const u=surface(page,'en');
  const now=Date.UTC(2026,1,1,12);
  u.now=()=>now;
  const db={root:{count:1},read:(i,done)=>done([{...defaults(),at:now,mg:100,lo:100,hi:100}]),
    lookup:(at,done)=>done({massKg:at<=now?50:80,vdLitresPerKg:at<=now?0.7:0.5})};
  u.read=(action,done)=>{u.release();action(db,done,now);};
  u.reload=()=>u.draw('home','','','',[]);
  graphScreen(u,f=>{fn=f;return 1;},()=>{fn=null;});
  u.forecast();fn();assert.equal(lines,2);
  u.plot({globalX:233});u.plot({globalX:233});
  assert.equal(page.value,'R 100   M 0 mg');
  u.press(16);assert.ok(focus);
  u.turn({value:51});assert.notEqual(page.value,'R 100   M 0 mg');
  u.plot({globalX:233});u.press(3);
  assert.equal(fn,null);
  assert.ok(!focus);
  assert.equal(page.value,'89 mg');
  assert.equal(page.note,'2.22 mg/L');
  assert.equal(page.b2,'2.00 mg/kg');
  u.press(10);u.press(10);
  assert.equal(fn,null);
  assert.equal(u.screen,'home');
  assert.equal(mg(0.001),'<1');
});

import {readForecast} from '../../src/watch/planning/graph.js';
test('F01 oversized scratch input never becomes a partial chart or an empty journal',()=>{
  let result,reads=0;
  const rows=Array(16).fill({...defaults(),mg:1,at:0,lo:1,hi:1});
  readForecast({root:{count:20},read:(i,next)=>{reads++;next(rows);}},r=>{result=r;},0);
  assert.equal(result,null);
  assert.equal(reads,9);
});

test('F07 compact graph, limit meter, detail tap, cancellation and density fallback',()=>{
  const fills=[];
  let frame,strokes=0,expanded=false;
  const ctx={fillRect(...args){fills.push(args);},beginPath(){},moveTo(){},lineTo(){},stroke(){strokes++;}};
  const page={$refs:{plot:{getContext:()=>ctx}}};
  const u=surface(page,'en');
  u.now=()=>0;
  graphScreen(u,fn=>{frame=fn;return 1;},()=>{frame=null;});
  u.forecast=detail=>{expanded=detail;};
  u.overview=()=>'summary';
  u.summary={today:100};
  u.snapshot={now:0,rows:[{...defaults(),mg:100,lo:100,hi:100,at:0}]};
  u.draw('home','','','',[]);
  u.dashboard(200);
  assert.equal(page.chart,'0px');
  assert.equal(strokes,0);
  u.draw('more','','','',[]);
  u.dashboard(200,true);
  frame();
  assert.equal(strokes,2);
  assert.deepEqual(fills[2],[8,0,120,5]);
  u.plot({globalX:233});
  assert.equal(expanded,true);
  u.dashboard(200,true);
  u.release();
  assert.equal(frame,null);
  u.snapshot.rows=null;
  u.background=(action,done)=>done(null);
  u.draw('home','','','',[]);
  u.dashboard(200);
  assert.equal(page.summary,'— Too many points');
  assert.equal(page.chart,'0px');
});
