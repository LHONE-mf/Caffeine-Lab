import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storedDose, directMg, portionMg, volumeMg } from '../src/dose.js';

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

test('B05 manual, known, partial and unknown ranges are distinct', () => {
  assert.deepEqual(storedDose(80.5), { mg: 81, lo: 81, hi: 81 });
  assert.deepEqual(storedDose(80.4, {lo:60.9,hi:99.1}), { mg:80,lo:60,hi:100 });
  for (const lo of [0,null]) for (const hi of [100,null]) {
    assert.deepEqual(storedDose(80, {lo,hi}), { mg:80,lo,hi });
  }
  for (const bounds of [{lo:80.1,hi:90},{lo:0,hi:79.9},{lo:-1,hi:null},
    {lo:null,hi:Infinity},{lo:NaN,hi:null},{}]) {
    assert.throws(() => storedDose(80,bounds), RangeError);
  }
});
