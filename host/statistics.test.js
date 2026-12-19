import test from 'node:test';
import assert from 'node:assert/strict';
import { completedDays } from './statistics.js';
import { localDay } from '../src/storage/records.js';

function record(at, mg, offset=0) {
  at = Date.parse(at);
  return Object.freeze({at,offset,day:localDay(at,offset),mg});
}
function stats(rows, now, since, period='week', offset=0) {
  return completedDays(Object.freeze(rows),{now:Date.parse(now),offset,since,period});
}
function days(count, emptyDays, recordedMg, averageMg) {
  return {days:count,emptyDays,recordedMg,averageMg};
}

test('G01 Wednesday excludes today and compares to two observed empty days',()=>{
  const rows = [record('2026-12-14T09:00Z',100),record('2026-12-16T08:00Z',80)];
  assert.deepEqual(stats(rows,'2026-12-16T12:00Z',20261201),{
    current:days(2,1,100,50),comparison:{
      current:days(2,1,100,50),previous:days(2,2,0,0),changeMg:50,changePercent:null
    }
  });
  assert.deepEqual(stats(rows.slice(1),'2026-12-16T12:00Z',20261216),{
    current:days(0,0,0,null),comparison:null
  });
  assert.deepEqual(stats(rows,'2026-12-16T12:00Z',20261216),{
    current:days(2,1,100,50),comparison:null
  });
});

test('G01 aligns observed days, counts zero-dose entries and sums servings',()=>{
  const rows = [
    record('2026-12-14T10:00Z',99),
    record('2026-12-15T10:00Z',10),
    record('2026-12-15T15:00Z',30),
    record('2026-12-08T10:00Z',20),
    record('2026-12-09T10:00Z',0)
  ];
  assert.deepEqual(stats(rows,'2026-12-17T12:00Z',20261208),{
    current:days(3,1,139,139/3),comparison:{
      current:days(2,1,40,20),previous:days(2,0,20,10),changeMg:10,changePercent:100
    }
  });
});

test('G01 uses the current local midnight and each entry’s saved date across DST',()=>{
  const rows = [
    record('2026-03-08T04:30Z',90,-300), // saved Saturday
    record('2026-03-09T02:30Z',60,-240), // saved Sunday
    record('2026-03-09T03:30Z',40,60)    // saved Monday while travelling
  ];
  assert.deepEqual(stats(rows,'2026-03-09T03:59Z',20260301,'week',-240).current,days(6,5,90,15));
  assert.deepEqual(stats(rows,'2026-03-09T04:00Z',20260301,'week',-240).current,days(0,0,0,null));
  assert.deepEqual(stats(rows,'2026-03-10T04:00Z',20260301,'week',-240).current,days(1,0,40,40));
});

test('G01 month and year comparisons stop at the shorter calendar period',()=>{
  const monthly = stats([record('2024-03-30T12:00Z',100)],'2024-03-31T12:00Z',20240101,'month');
  assert.deepEqual(monthly.current,days(30,29,100,100/30));
  assert.deepEqual(monthly.comparison.previous,days(29,29,0,0));
  assert.deepEqual(monthly.comparison.current,days(29,29,0,0));
  const yearly = stats([record('2024-02-29T12:00Z',59)],'2024-03-01T00:00Z',20230101,'year');
  assert.deepEqual(yearly.current,days(60,59,59,59/60));
  assert.deepEqual(yearly.comparison.previous,days(60,60,0,0));
  assert.deepEqual(stats([],'2025-01-01T00:00Z',20231201,'year').current,days(0,0,0,null));
  assert.deepEqual(stats([],'2025-01-02T00:00Z',20241231,'month').comparison,null);
});
