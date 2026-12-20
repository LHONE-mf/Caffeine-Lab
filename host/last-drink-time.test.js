import test from 'node:test';
import assert from 'node:assert/strict';
import { localDay } from '../src/storage/records.js';
import { lastDrinkTime } from './last-drink-time.js';

function row(id, stamp, offset=0, mg=80) {
  const at = Date.parse(stamp);
  return Object.freeze({id,at,offset,day:localDay(at,offset),mg});
}
const options = Object.freeze({now:Date.parse('2026-12-25T18:00Z'),offset:0,since:20261201,period:'month'});

test('G04 canonical midnight and antipodal cases',()=>{
  const midnight = lastDrinkTime([
    row(1,'2026-12-02T21:50Z',120), // Dec 2 23:50
    row(2,'2026-12-02T22:10Z',120)  // Dec 3 00:10
  ],options);
  assert.equal(midnight.days,2);
  assert.equal(midnight.minute,0);
  assert.ok(midnight.resultantLength > 0.99);
  const opposite = lastDrinkTime([row(1,'2026-12-01T00:00Z'),row(2,'2026-12-03T12:00Z')],options);
  assert.equal(opposite.days,2);
  assert.equal(opposite.minute,null);
  assert.ok(opposite.resultantLength < 1e-14);
});

test('G04 selects latest instant per saved local day, using id on ties and retaining 0 mg',()=>{
  const rows = Object.freeze([
    row(50,'2026-12-05T21:00Z',120),   // Dec 5 23:00, later wall time but earlier instant
    row(2,'2026-12-05T22:15Z',0),
    row(3,'2026-12-05T22:15Z',60,0), // Dec 5 23:15, wins tie
    row(80,'2026-12-25T04:30Z',-300) // Dec 24 23:30, still included
  ]);
  assert.deepEqual(lastDrinkTime(rows.slice(0,3),options),{days:1,minute:1395,resultantLength:1});
  assert.equal(lastDrinkTime(rows,options).days,2);
  const shifted = {...options, now:Date.parse('2026-12-25T04:45Z'),offset:-300};
  assert.deepEqual(lastDrinkTime(rows,shifted),{days:1,minute:1395,resultantLength:1});
});

test('G04 empty observation, empty completed days and unfinished today',()=>{
  const empty = {days:0,minute:null,resultantLength:null};
  assert.deepEqual(lastDrinkTime([],{...options,since:20261225}),empty);
  assert.deepEqual(lastDrinkTime([],options),empty);
  assert.deepEqual(lastDrinkTime([row(1,'2026-12-25T00:00Z')],options),empty);
  assert.deepEqual(lastDrinkTime([row(1,'2026-11-30T23:59Z')],options),empty);
  assert.deepEqual(lastDrinkTime([row(1,'2026-12-03T00:01Z',0,0)],{...options,since:20261205}),
    {days:1,minute:1,resultantLength:1});
});

test('G04 hides below 0.1 and displays at and above the threshold',()=>{
  for (const noonDays of [10,11,12]) {
    const rows = Array.from({length:20},(_,i)=>{
      const date = String(i+1).padStart(2,'0');
      return row(i+1,'2026-12-'+date+(i<noonDays?'T12:00Z':'T00:00Z'));
    });
    const result = lastDrinkTime(rows,options);
    assert.ok(Math.abs(result.resultantLength - (noonDays-10)/10) < 1e-14);
    if (noonDays===10) assert.equal(result.minute,null);
    else assert.ok(Math.abs(result.minute-720) < 1e-10);
  }
});

test('G04 keeps fractional minutes and minute rounding wraps at midnight',()=>{
  const rows = [row(1,'2026-12-01T23:59Z'),row(2,'2026-12-02T00:00Z'),row(3,'2026-12-03T00:00Z')];
  const {minute} = lastDrinkTime(rows,options);
  assert.ok(Math.abs(minute - (1440-1/3)) < 1e-6);
  assert.equal(Math.round(minute)%1440,0);
});
