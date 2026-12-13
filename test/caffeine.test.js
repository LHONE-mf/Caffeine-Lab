// Legacy elimination-only prototype smoke (not V1 kinetics; see docs/CORE_CONTRACT.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { remainingMg, consumedMg, hoursUntilBelow } from '../tools/legacy-smoke.js';
const h = 3600000;
const approx = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} != ${expected}`);
test('no doses', () => approx(remainingMg([], 0), 0));
test('one dose at ingestion', () => approx(remainingMg([{mg: 100, at: 0}], 0), 100));
test('one half-life', () => approx(remainingMg([{mg: 100, at: 0}], 5*h), 50));
test('two half-lives', () => approx(remainingMg([{mg: 100, at: 0}], 10*h), 25));
test('overlapping doses', () => approx(remainingMg([{mg: 100, at: 0},{mg: 80, at: 5*h}], 5*h), 130));
test('future dose excluded', () => approx(remainingMg([{mg: 100, at: h}], 0), 0));
test('custom half-life', () => approx(remainingMg([{mg: 100, at: 0}], 3*h, 3), 50));
test('consumed during interval includes start, excludes end', () => approx(consumedMg([{mg: 100,at:0},{mg:80,at:h},{mg:20,at:2*h}], h, 2*h), 80));
test('time to threshold', () => approx(hoursUntilBelow([{mg: 100,at:0}], 0, 25), 10));
test('already below threshold', () => approx(hoursUntilBelow([{mg: 10,at:0}], 0, 25), 0));
test('invalid dose and half-life', () => {assert.throws(()=>remainingMg([{mg:-1,at:0}],0)); assert.throws(()=>remainingMg([],0,0));});
test('invalid timestamp and threshold', () => {assert.throws(()=>remainingMg([],NaN)); assert.throws(()=>hoursUntilBelow([],0,0));});
