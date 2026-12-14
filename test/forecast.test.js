import test from 'node:test';
import assert from 'node:assert/strict';
import {HOUR,totalState} from '../src/kinetics.js';
import {remainingRange} from '../src/range.js';
import {series,dayWindow} from '../src/forecast/series.js';
import {defaults} from '../src/storage/settings.js';

const cup={...defaults(),at:0,mg:100,lo:100,hi:100};
test('F01 centered windows, simultaneous doses, bounds and M01 peak',()=>{
  const rows=[cup,{...cup,mg:20,lo:null,hi:30}];
  for (const hours of [12,24,48]) {
    const s=series(rows,0,hours,null,256);
    assert.equal(s.end,-s.start);
    assert.equal(s.end-s.start,hours*HOUR);
    assert.deepEqual(s.points.filter(p=>p.at===0).map(p=>[p.R,p.M,p.hi,p.incomplete]),[[0,0,0,false],[120,0,130,true]]);
    assert.ok(Math.abs(s.peak.at/60000-50.760937196)<0.001);
    assert.ok(s.points.some(p=>Math.abs(p.at-s.peak.at)<2));
    for (const p of s.points) {
      if (p.at===0) continue;
      assert.equal(p.M,totalState(rows,p.at).M);
      assert.equal(p.hi,remainingRange(rows,p.at).hi);
    }
  }
});
test('F01 local day is half-open and follows timezone transitions',()=>{
  const prev=process.env.TZ;
  try {
    process.env.TZ='America/New_York';
    for (const [day,n] of [[20260308,23],[20261101,25]]) {
      const {start,end}=dayWindow(day);
      assert.equal(end-start,n*HOUR);
      const points=series([{...cup,at:start},{...cup,at:end}],end,24,day,240).points;
      assert.equal(points[1].R,100);
      assert.ok(points.at(-1).R<10);
    }
  } finally {if(prev) process.env.TZ=prev;else delete process.env.TZ;}
});
