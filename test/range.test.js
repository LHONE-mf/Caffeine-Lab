import { test } from 'node:test';
import assert from 'node:assert/strict';
import { remainingRange } from '../src/range.js';
import { HOUR } from '../src/kinetics.js';

const d = {mg:80,lo:60,hi:100,at:0,absorptionHalfLifeMinutes:10,eliminationHalfLifeHours:5};
test('B08 M03 interval contributions retain incomplete flags and ordering', () => {
  const unknown = {...d,hi:null};
  assert.deepEqual(remainingRange([d,unknown],0),
    {lo:120,mg:160,hi:180,incomplete:true,unknownUpper:true,limited:false});
  assert.equal(remainingRange([{...d,lo:null}],0).unknownUpper,false);
  assert.equal(remainingRange([unknown],-1).incomplete,false);
  const old = remainingRange([unknown],60*HOUR);
  assert.ok(old.limited && old.incomplete && !old.unknownUpper && old.mg>0);
  assert.equal(remainingRange([{...unknown,mg:0.1,lo:0}],0).unknownUpper,true);
  assert.throws(() => remainingRange([{...d,lo:81}],0));
  for (let h=0;h<48;h++) {
    const r=remainingRange([d,{...d,at:HOUR,eliminationHalfLifeHours:2}],h*HOUR);
    assert.ok(r.lo<=r.mg && r.mg<=r.hi && !r.incomplete);
  }
});
