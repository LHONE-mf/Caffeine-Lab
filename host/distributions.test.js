import test from 'node:test';
import assert from 'node:assert/strict';
import { distributions } from './distributions.js';
import { breakdown } from '../src/statistics/drinks.js';
import { completedDays } from './statistics.js';
import { localDay } from '../src/storage/records.js';

function row(stamp, mg, drinkId='manual', offset=0, portion=1) {
  const at=Date.parse(stamp);
  return Object.freeze({at,offset,day:localDay(at,offset),mg,drinkId,portion});
}
function options(now, since, period, offset=0) {
  return {now:Date.parse(now),offset,since,period};
}

test('G03 separate top fives use recorded mg and count a fractional entry once',()=>{
  const rows = [
    row('2026-12-01T10:00Z',300,'espresso',0,0.5),
    ...Array.from({length:6},()=>row('2026-12-02T10:00Z',25,'filter')),
    ...Array.from({length:5},()=>row('2026-12-03T10:00Z',20,'black-tea')),
    ...Array.from({length:4},()=>row('2026-12-04T10:00Z',20,'diet-us')),
    ...Array.from({length:3},()=>row('2026-12-05T10:00Z',20,'user-10')),
    ...Array.from({length:2},()=>row('2026-12-06T10:00Z',20,'user-20')),
    row('2026-12-03T14:00Z',900),
    row('2026-12-04T14:00Z',400,'raw-espresso')
  ];
  const stats = distributions(Object.freeze(rows),options('2026-12-08T12:00Z',20261201,'month'));
  assert.deepEqual(stats.byMg.leaders.map(r=>r.drinkId),['espresso','filter','black-tea','diet-us','user-10']);
  assert.deepEqual(stats.byEntries.leaders.map(r=>r.drinkId),['filter','black-tea','diet-us','user-10','user-20']);
  assert.deepEqual(stats.byMg.leaders[0],{drinkId:'espresso',recordedMg:300,entries:1});
  assert.deepEqual(stats.unidentified,{recordedMg:1300,entries:2});
});

test('G03 tie crossing fifth place reports contenders without a tie-break',()=>{
  const ids = ['espresso','filter','black-tea','diet-us','user-10','user-20'];
  const rows = ids.map((id,i)=>row('2026-12-03T10:00Z',i<4 ? 100-i : 50,id));
  const stats = distributions(rows,options('2026-12-08T12:00Z',20261201,'month'));
  assert.equal(stats.byMg.leaders.length,4);
  assert.equal(stats.byMg.cutoffTie.slots,1);
  assert.deepEqual(new Set(stats.byMg.cutoffTie.candidates.map(x=>x.drinkId)),new Set(ids.slice(-2)));
  assert.deepEqual(stats.byEntries.leaders,[]);
  assert.equal(stats.byEntries.cutoffTie.slots,5);
  assert.equal(stats.byEntries.cutoffTie.candidates.length,6);
});

test('G03 bins use the saved offset across 00:00, 04:00 and 23:59',()=>{
  const rows = [
    row('2026-12-05T21:00Z',10,'manual',180), // Dec 6 00:00
    row('2026-12-06T08:59Z',20,'manual',-300), // Dec 6 03:59
    row('2026-12-06T09:00Z',30,'manual',-300), // Dec 6 04:00
    row('2026-12-06T18:29Z',40,'manual',330), // Dec 6 23:59
    row('2026-12-06T18:30Z',90,'manual',330) // Dec 7 00:00, unfinished
  ];
  const stats = distributions(rows,options('2026-12-07T08:00Z',20261205,'month',-300));
  assert.deepEqual(stats.intervals.map(x=>[x.startHour,x.recordedMg,x.entries]),
    [[0,30,2],[4,30,1],[8,0,0],[12,0,0],[16,0,0],[20,40,1]]);
  assert.deepEqual(stats.series.points,[
    {key:20261205,observedDays:1,recordedMg:0,entries:0},
    {key:20261206,observedDays:1,recordedMg:100,entries:4}
  ]);
});

test('G03 year totals and month details use the same local bounds at leap day and rollover',()=>{
  const rows = [
    row('2023-12-31T23:59Z',4),
    row('2023-12-31T22:00Z',10,'manual',120), // Jan 1 local
    row('2024-02-29T23:58Z',30),
    row('2024-03-01T00:01Z',40),
    row('2024-12-31T23:59Z',50)
  ];
  const query = options('2024-12-31T23:59Z',20240201,'year');
  const year = distributions(rows,query);
  assert.equal(year.series.unit,'month');
  assert.equal(year.series.points.length,12);
  assert.equal(year.total.recordedMg,completedDays(rows,query).current.recordedMg);
  assert.equal(year.observedDays,365); // Earlier local record extends observation to Jan 1
  assert.deepEqual(year.series.points.slice(0,3),[
    {key:202401,observedDays:31,recordedMg:10,entries:1},
    {key:202402,observedDays:29,recordedMg:30,entries:1},
    {key:202403,observedDays:31,recordedMg:40,entries:1}
  ]);
  assert.equal(year.series.points.reduce((sum,p)=>sum+p.recordedMg,0),year.total.recordedMg);
  assert.equal(year.series.points.reduce((sum,p)=>sum+p.entries,0),year.total.entries);
  for (const point of year.series.points) {
    const details = distributions(rows,{...query,month:point.key%100});
    assert.equal(details.series.unit,'day');
    assert.equal(details.observedDays,point.observedDays);
    assert.deepEqual(details.total,{recordedMg:point.recordedMg,entries:point.entries});
  }
  assert.equal(distributions(rows,{...query,month:2}).series.points.at(-1).key,20240229);
  assert.deepEqual(distributions(rows,{...query,now:Date.parse('2025-01-01T00:00Z')}).total,
    {recordedMg:0,entries:0});
  assert.throws(()=>distributions(rows,{...query,month:13}),RangeError);
});

test('G03 distinguishes no observation, no entries and a zero-mg serving',()=>{
  const query = options('2026-03-02T15:00Z',20260302,'year');
  const none = distributions([],query);
  assert.ok(none.series.points.every(p=>p.observedDays===0 && p.entries===0));
  assert.deepEqual(distributions([],{...query,month:4}).series.points,[]);
  const empty = distributions([],{...query,since:20260301,month:3});
  const zero = distributions([row('2026-03-01T10:00Z',0,'user-1')],{...query,month:3});
  assert.equal(empty.observedDays,1);
  assert.equal(empty.total.entries,0);
  assert.deepEqual(zero.total,{recordedMg:0,entries:1});
  assert.equal(zero.byEntries.leaders[0].drinkId,'user-1');
});

test('P6 bounded drink summary keeps category totals even when exact rankings are unavailable',()=>{
  const summary=breakdown('en');
  for(let i=0;i<65;i++) summary.include({...row('2026-03-01T04:00Z',1,'user-'+i),name:'Synthetic',source:'manual'});
  assert.deepEqual(summary.finish(),{categories:[{name:'unknown',recordedMg:65,entries:65}],intervals:[0,65,0,0,0,0]});
});
