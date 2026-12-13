import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { doseState, HOUR } from '../src/kinetics.js';

const cases = JSON.parse(readFileSync(new URL('./fixtures/kinetics.json', import.meta.url)));
const standard = cases[0].dose;
function close(actual, expected, tolerance = 1e-10) {
  assert.ok(Math.abs(actual - expected) <= tolerance, actual + ' != ' + expected);
}

test('B06 Python Decimal vs JS at all sample times and kinetic extremes', () => {
  for (const {dose, samples} of cases) for (const sample of samples) {
    const state = doseState(dose, sample.at);
    for (const key of ['A','M','R']) close(state[key], sample[key]);
    close(state.A + state.M, state.R);
    if (sample.at === 1) close(state.M, sample.M, 1e-16);
  }
  for (const bad of [NaN,Infinity,'0',null]) {
    assert.throws(() => doseState(standard, bad), RangeError);
    assert.throws(() => doseState({...standard,at:bad}, 0), RangeError);
    assert.throws(() => doseState({...standard,mg:bad}, -1), RangeError);
  }
  assert.throws(() => doseState({...standard,eliminationHalfLifeHours:1},0));
});
