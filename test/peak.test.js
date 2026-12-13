import { test } from 'node:test';
import assert from 'node:assert/strict';
import { peak48 } from '../src/peak.js';
import { HOUR, totalState } from '../src/kinetics.js';

const dose = {mg:100,at:0,absorptionHalfLifeMinutes:10,eliminationHalfLifeHours:5};
test('B09 M01, start/end maxima and no valid future contribution', () => {
  const peak = peak48([dose],0);
  assert.ok(Math.abs(peak.at/60000-50.760937196)<0.00002);
  assert.ok(Math.abs(peak.M-88.933377114)<1e-8);
  assert.equal(peak48([dose],HOUR).at,HOUR);
  assert.equal(peak48([{...dose,at:47.9*HOUR}],0).at,48*HOUR);
  assert.deepEqual(peak48([{...dose,at:48*HOUR}],0),{at:0,M:0});
  assert.deepEqual(peak48([],500),{at:500,M:0});
});

test('B09 finds the global peak on either side of coincident future doses', () => {
  for (const mg of [1,200]) {
    const later = {...dose,mg,at:20*HOUR,absorptionHalfLifeMinutes:60,eliminationHalfLifeHours:2};
    const doses = [later,dose,later];
    const best = peak48(doses,0);
    assert.equal(best.at>later.at,mg===200);
    for (let minute=0;minute<=48*60;minute++) {
      assert.ok(totalState(doses,minute*60000).M<=best.M+1e-9);
    }
  }
});
