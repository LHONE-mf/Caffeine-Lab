import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateKinetics, validateProfile, convertMass, convertVolume } from '../src/profile.js';

const standard = { absorptionHalfLifeMinutes: 10, eliminationHalfLifeHours: 5, vdLitresPerKg: 0.7, massKg: null };
test('B03 accepts all permitted kinetic steps including minimum ka/ke=2', () => {
  for (let a = 1; a <= 60; a++) {
    for (let e = 2; e <= 24; e += 0.5) validateKinetics(a, e);
  }
});
test('B03 rejects out-of-range, off-step and nonnumeric kinetics', () => {
  for (const a of [0, 61, 10.5, '10', null, undefined, NaN, Infinity]) {
    assert.throws(() => validateKinetics(a, 5), RangeError);
  }
  for (const e of [1, 1.5, 25, 5.25, '5', null, undefined, NaN, Infinity]) {
    assert.throws(() => validateKinetics(60, e), RangeError);
  }
});
test('B03 validates optional mass and distribution volume steps', () => {
  validateProfile(standard);
  validateProfile({ ...standard, massKg: 80 });
  for (let i = 6; i <= 30; i++) validateProfile({ ...standard, vdLitresPerKg: i / 20 });
  for (const v of [0.29, 1.51, 0.725, '0.7', NaN, Infinity, null]) {
    assert.throws(() => validateProfile({ ...standard, vdLitresPerKg: v }), RangeError);
  }
  for (const m of [0, -1, '80', undefined, NaN, Infinity]) {
    assert.throws(() => validateProfile({ ...standard, massKg: m }), RangeError);
  }
});
test('B03 converts kg/lb and mL/US fluid ounces both ways without intermediate rounding', () => {
  assert.equal(convertMass(1, 'lb', 'kg'), 0.45359237);
  assert.ok(Math.abs(convertMass(convertMass(80, 'kg', 'lb'), 'lb', 'kg') - 80) < 1e-10);
  assert.equal(convertVolume(1, 'us fl oz', 'ml'), 29.5735295625);
  assert.ok(Math.abs(convertVolume(convertVolume(250, 'ml', 'us fl oz'), 'us fl oz', 'ml') - 250) < 1e-10);
  assert.equal(convertVolume(0, 'ml', 'us fl oz'), 0);
  assert.equal(convertMass(80, 'kg', 'kg'), 80);
});
test('B03 rejects invalid units, values and conversion overflow', () => {
  for (const v of [-1, '1', null, NaN, Infinity]) {
    assert.throws(() => convertMass(v, 'lb', 'kg'), RangeError);
    assert.throws(() => convertVolume(v, 'ml', 'us fl oz'), RangeError);
  }
  assert.throws(() => convertMass(0, 'kg', 'lb'), RangeError);
  assert.throws(() => convertMass(1, 'g', 'kg'), RangeError);
  assert.throws(() => convertVolume(1, 'ml', 'uk fl oz'), RangeError);
  assert.throws(() => convertMass(Number.MAX_VALUE, 'kg', 'lb'), RangeError);
  assert.throws(() => convertVolume(Number.MAX_VALUE, 'us fl oz', 'ml'), RangeError);
});
