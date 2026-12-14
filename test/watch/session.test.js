import { runtime } from '../../src/watch/runtime.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sessionSummary, quickDose } from '../../src/caffeine.js';
import { HOUR } from '../../src/kinetics.js';

test('B12 product summary uses V1 across midnight, rejects future records and keeps zero', () => {
  const entries = [quickDose(100,0),quickDose(0,5*HOUR)];
  assert.equal(sessionSummary(entries,0,5*HOUR).today,100);
  const s = sessionSummary(entries,1,5*HOUR);
  assert.equal(s.today,0);
  assert.equal(s.goal.minutes,315);
  assert.ok(Math.abs(s.remaining-51.724137928)<1e-8);
  assert.throws(() => sessionSummary(entries,0,0));
  assert.throws(() => sessionSummary([],2,1));
  assert.throws(() => quickDose(-1,0));
  assert.equal(sessionSummary([quickDose(25,1)],0,1).goal.minutes,0);
  assert.equal(sessionSummary([quickDose(25000,0)],0,1).goal.reason,'over-48h');
});

import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { product } from '../../src/product.js';
import { fakeFile } from '../../tools/fake-file.js';

function screen(f, clock) {
  const source = readFileSync('wearable/entry/src/main/js/MainAbility/pages/index/index.js','utf8');
  const imports = "import file from '@system.file';\nimport device from '@system.device';\nimport { product } from '../../common/product';";
  assert.ok(source.startsWith(imports));
  const page = runInNewContext(source.replace(imports,'').replace('export default','var page =')+'\npage',
    {product,$app:{journal:runtime},device:{getInfo:o=>o.success({language:clock.language || "en"})},file:f.file,Date:{now:()=>clock.now},setTimeout:f.later,clearTimeout:f.clear});
  Object.assign(page,page.data);
  page.onInit();
  page.onShow();
  f.drain();
  return page;
}

function tap(f,p,...keys) {
  for(const key of keys) {p['k'+key]();f.drain();}
}
test('C12 retains P1 handler vectors with persistence across restart and clock rollback',()=>{
  const f=fakeFile(),clock={now:Date.UTC(2026,0,1,12)};
  let p=screen(f,clock);
  assert.equal(f.calls.filter(c=>c.write).length,0);
  tap(f,p,6);
  p.k5();p.k5();
  assert.equal(p.note,'Saving...');
  f.drain();
  assert.equal(p.b8,'25 mg · 10:15');
  assert.equal(p.note,'Saved');
  p.onDestroy();
  clock.now--;
  p=screen(f,clock);
  assert.equal(p.value,'Calculation error');
  assert.equal(p.title,'Error');
  clock.now+=1+5*HOUR;
  p.onShow();f.drain();
  assert.equal(p.value,'52 mg');
  tap(f,p,7);
  assert.equal(p.value,'0 mg');
  tap(f,p,4,5,6);
  assert.equal(p.b8,'25 mg · 18:25');
  tap(f,p,3,1,0,1,0,0,11,5);
  assert.equal(p.note,'Saved · Over goal');
  clock.now+=48*HOUR;
  p=screen(f,clock);
  assert.equal(p.title,'Today 0 / 100 mg');
  assert.equal(p.value,'<1 mg');
});

test('C12 failed write requires reload, original is retained, no automatic retry after hide',()=>{
  const f=fakeFile(),p=screen(f,{now:Date.UTC(2026,0,1,12)});
  tap(f,p,6,4);
  p.k5();f.drain('torn',4);
  assert.equal(p.note,'Retry read');
  assert.equal(p.title,'Error');
  tap(f,p,5,0);
  assert.equal(p.value,'60 mg');
  p.k6(); f.dispatch();
  p.onHide();p.onShow();f.reply();f.drain();
  assert.equal(p.value,'60 mg');
  assert.equal(p.note,'Remaining');
});
test('D07 watch entry, portion, busy guard, favorite after restart and recovery',()=>{
  const f=fakeFile(),clock={now:Date.UTC(2026,0,1,12)};
  let p=screen(f,clock);
  tap(f,p,6,4,0,4);
  assert.equal(p.title,'Espresso');
  tap(f,p,1);
  assert.equal(p.title,'Filter coffee');
  tap(f,p,3,1,15,5,11);
  assert.equal(p.value,'135 mg');
  p.k0();p.k0();f.drain();
  assert.equal(p.title,'Today 195 mg');
  tap(f,p,0,4,1,4);
  assert.equal(p.title,'Today 195 mg');
  p.onDestroy();
  p=screen(f,clock);
  tap(f,p,0,4);
  assert.equal(p.title,'Filter coffee');
  assert.equal(p.b4,'Favorite −');
  tap(f,p,10,10,7);
  assert.equal(p.title,'Today 60 mg');
  tap(f,p,0);
  p.k0();f.drain('torn',4);
  assert.equal(p.note,'Retry read');
  tap(f,p,0);
  assert.equal(p.title,'Today 60 mg');
});
test('E11 show returns home, numeric focus released on hide, stale events ignored',()=>{
  for(const language of ['ru','zh','en']) {
    const f=fakeFile(),p=screen(f,{now:Date.UTC(2026,0,1,12),language});
    const events=[];
    p.$refs={knob:{rotation:o=>events.push(o.focus)}};
    tap(f,p,6);
    const home=p.title;
    p.swipe({direction:'left'});f.drain();
    tap(f,p,5,1,16);p.turn({value:55});
    assert.equal(p.value,'2');
    p.onHide();p.k5();p.turn({value:51});
    assert.equal(p.value,'2');
    p.onShow();f.drain();
    assert.equal(p.title,home);
    tap(f,p,0,5,16);
    p.onDestroy();
    assert.deepEqual(events,[true,false,true,false]);
  }
});
