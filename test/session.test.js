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

test('B12 product handlers use the same session kernel and expose calculation failures', async () => {
  const { readFileSync } = await import('node:fs');
  const { runInNewContext } = await import('node:vm');
  const source = readFileSync('wearable/entry/src/main/js/MainAbility/pages/index/index.js','utf8');
  const first = "import { quickDose, sessionSummary } from '../../common/caffeine';";
  assert.ok(source.startsWith(first));
  let now = Date.UTC(2026,0,1,12);
  class Clock extends Date { static now() { return now; } }
  const page = runInNewContext(source.replace(first,'').replace('export default','var page =')+'\npage',
    {quickDose,sessionSummary,Date:Clock});
  Object.assign(page,page.data);
  page.onInit();
  page.add100();
  assert.equal(page.thresholdText,'25 mg in 10h 15m');
  now -= 1;
  page.onShow();
  assert.equal(page.thresholdText,'Calculation error');
  now += 1 + 5*HOUR;
  page.onShow();
  assert.equal(page.remainingText,'52 mg');
  page.undo();
  assert.equal(page.remainingText,'0 mg');
  page.add60();
  page.add100();
  page.add150();
  assert.equal(page.thresholdText,'25 mg in 18h 25m');
  now += 48*HOUR;
  page.onShow();
  assert.equal(page.remainingText,'<1 mg');
  assert.equal(page.todayText,'Today: 0 mg');
});
