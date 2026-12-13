import { test } from 'node:test';
import assert from 'node:assert/strict';
import { directMg, portionMg, volumeMg } from '../src/dose.js';

test('B04 direct, portions and volume retain fractional mg until storage', () => {
  assert.equal(directMg(0), 0);
  assert.equal(portionMg(1.5, 80), 120);
  assert.equal(volumeMg(250, 32), 80);
  assert.equal(volumeMg(25, 1), 0.25);
  for (const bad of [null, undefined, '0', -1, NaN, Infinity]) {
    assert.throws(() => directMg(bad), RangeError);
    for (const fn of [volumeMg, portionMg]) {
      assert.throws(() => fn(bad, 0), RangeError);
      assert.throws(() => fn(0, bad), RangeError);
      assert.throws(() => fn(Number.MAX_VALUE, 200), RangeError);
    }
  }
});
