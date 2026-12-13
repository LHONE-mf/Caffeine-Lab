import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { totalState, relativeState, doseState, HOUR } from '../src/kinetics.js';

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

test('B07 historical profiles, superposition and display units', () => {
  const doses = [standard, {...cases[1].dose, at:HOUR}];
  const state = totalState(doses,HOUR);
  const prior = doseState(standard,HOUR);
  close(state.A,prior.A+100);
  close(state.M,prior.M);
  const profile = {...standard, massKg:80, vdLitresPerKg:0.7};
  const units = relativeState(doses,HOUR,profile);
  close(units.mgPerKg,state.R/80);
  close(units.mgPerLitre,state.M/56);
  assert.deepEqual(relativeState(doses,HOUR,{...profile,massKg:null}),{reason:'missing-mass'});
  assert.deepEqual(totalState([],0),{A:0,M:0,R:0});
  assert.throws(() => totalState([],NaN));
  assert.throws(() => totalState(Array(2).fill({...standard,mg:Number.MAX_VALUE}),0));
});

test('B07 mass, non-negativity, monotonic R, linearity for 2700 profiles', () => {
  for (let a=1; a<=60; a++) for (let e=2; e<=24; e+=0.5) {
    const d = {...standard,absorptionHalfLifeMinutes:a,eliminationHalfLifeHours:e};
    let previous = d.mg;
    for (const at of [0,1,1000,60000,HOUR,24*HOUR,48*HOUR,720*HOUR]) {
      const s = doseState(d,at);
      assert.ok(s.A>=0 && s.M>=0 && s.R<=previous+1e-12);
      if (at===0) assert.equal(s.R,d.mg);
      previous = s.R;
      close(totalState([d,d],at).R, doseState({...d,mg:200},at).R);
    }
  }
});
