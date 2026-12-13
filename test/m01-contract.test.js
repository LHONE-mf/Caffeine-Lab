import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { doseState } from '../src/kinetics.js';
import { peak48 } from '../src/peak.js';
import { timeToGoal } from '../src/timing.js';

const m01 = JSON.parse(readFileSync(new URL('./fixtures/m01.json', import.meta.url), 'utf8'));

// B01: preserve the approved reference case. B02 independently verifies these values;
// B06/B09/B11 compare the actual V1 kernel, not the legacy smoke.
test('M01 contract: UTC ms, dose and half-life units, reference states', () => {
  assert.deepEqual(m01.dose, {
    mg: 100, at: 0, absorptionHalfLifeMinutes: 10, eliminationHalfLifeHours: 5
  });
  assert.deepEqual(m01.samples.map(s => s.at), [0, 10 * 60000, 5 * 3600000, 48 * 3600000]);
  assert.deepEqual(m01.samples[0], { at: 0, A: 100, M: 0, R: 100 });
  assert.equal(m01.samples[1].A, 50);
  assert.ok(Math.abs(m01.samples[1].A + m01.samples[1].M - m01.samples[1].R) < 1e-8);
  assert.ok(m01.samples.every((s, i) => s.R >= 0 && (!i || s.R <= m01.samples[i - 1].R)));
  assert.equal(Math.ceil(m01.threshold.hours * 60), m01.threshold.roundedMinutes);
  assert.equal(m01.threshold.roundedMinutes, 615);
});


test('M01 V1 kernel: states, peak and goal verified against approved fixture', () => {
  const d = {...m01.dose, lo:100, hi:100};
  for (const {at,...values} of m01.samples) {
    const state = doseState(d,at);
    for (const key of Object.keys(values)) assert.ok(Math.abs(state[key]-values[key])<1e-8);
  }
  const peak = peak48([d],0);
  assert.ok(Math.abs(peak.M-m01.peak.M)<1e-8);
  assert.ok(Math.abs(peak.at/60000-m01.peak.minutes)<1/60000);
  assert.equal(timeToGoal([d],0,m01.threshold.mg,false).minutes,m01.threshold.roundedMinutes);
});
