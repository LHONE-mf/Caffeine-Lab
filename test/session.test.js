import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sessionSummary, quickDose } from '../src/caffeine.js';
import { HOUR } from '../src/kinetics.js';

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
import { product } from '../src/product.js';
import { fakeFile } from '../tools/fake-file.js';

function screen(f, clock) {
  const source = readFileSync('wearable/entry/src/main/js/MainAbility/pages/index/index.js','utf8');
  const imports = "import file from '@system.file';\nimport { product } from '../../common/product';";
  assert.ok(source.startsWith(imports));
  const page = runInNewContext(source.replace(imports,'').replace('export default','var page =')+'\npage',
    {product,file:f.file,Date:{now:()=>clock.now},setTimeout:f.later,clearTimeout:f.clear});
  Object.assign(page,page.data);
  page.onInit();
  page.onShow();
  f.drain();
  return page;
}

test('C12 retains P1 handler vectors with persistence across restart and clock rollback',()=>{
  const f=fakeFile(),clock={now:Date.UTC(2026,0,1,12)};
  let page=screen(f,clock);
  assert.equal(f.calls.filter(c=>c.write).length,0);
  page.add100();
  page.add100();
  assert.equal(page.status,'Saving...');
  f.drain();
  assert.equal(page.thresholdText,'25 mg in 10h 15m');
  assert.equal(page.status,'P3 / Saved');
  page.onDestroy();
  clock.now--;
  page=screen(f,clock);
  assert.equal(page.thresholdText,'Calculation error');
  assert.equal(page.remainingText,'--');
  clock.now+=1+5*HOUR;
  page.onShow();
  f.drain();
  assert.equal(page.remainingText,'52 mg');
  page.undo(); f.drain();
  assert.equal(page.remainingText,'0 mg');
  page.add60(); f.drain();
  page.add100(); f.drain();
  page.add150(); f.drain();
  assert.equal(page.thresholdText,'25 mg in 18h 25m');
  page.limit(); f.drain();
  assert.equal(page.status,'P3 / Saved / Over');
  clock.now+=48*HOUR;
  page=screen(f,clock);
  assert.equal(page.limitText,'Limit 100');
  assert.equal(page.remainingText,'<1 mg');
  assert.equal(page.todayText,'Today: 0 mg');
});

test('C12 failed write requires reload, original is retained, no automatic retry after hide',()=>{
  const f=fakeFile(),clock={now:Date.UTC(2026,0,1,12)};
  const page=screen(f,clock);
  page.add60(); f.drain();
  page.add100(); f.drain('torn',4);
  assert.equal(page.status,'Tap to reload');
  assert.equal(page.remainingText,'--');
  page.add100(); f.drain();
  page.reload(); f.drain();
  assert.equal(page.remainingText,'60 mg');
  page.add150(); f.dispatch();
  page.onHide(); page.onShow();
  f.reply();
  f.drain();
  assert.equal(page.remainingText,'60 mg');
  assert.equal(page.status,'P3 / Ready');
});

test('D07 watch entry, portion, busy guard, favorite after restart and recovery',()=>{
  const f=fakeFile(),clock={now:Date.UTC(2026,0,1,12)};
  let p=screen(f,clock);
  p.add60(); f.drain();
  p.menu();
  assert.equal(p.todayText,'Espresso');
  p.add150();
  assert.equal(p.todayText,'Filter coffee');
  p.limit();
  assert.equal(p.remainingText,'135 mg');
  p.add100(); p.add100(); f.drain();
  assert.equal(p.todayText,'Today: 195 mg');
  p.menu(); p.add150(); p.undo(); f.drain();
  assert.equal(p.todayText,'Today: 195 mg');
  p.onDestroy();
  p=screen(f,clock);
  p.menu();
  assert.equal(p.todayText,'Filter coffee');
  assert.equal(p.undoText,'Unfavorite');
  p.menu(); f.drain();
  p.undo(); f.drain();
  assert.equal(p.todayText,'Today: 60 mg');
  p.menu(); p.add100(); f.drain('torn',4);
  assert.equal(p.status,'Tap to reload');
  p.reload(); f.drain();
  assert.equal(p.todayText,'Today: 60 mg');
});
