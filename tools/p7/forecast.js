// node --expose-gc tools/p7/forecast.js
import assert from 'node:assert/strict';
import {point} from '../../src/forecast/series.js';
import {readForecast} from '../../src/watch/planning/graph.js';
import {all,start} from '../journal-host.js';
import {longLog,now} from '../long-log.js';

process.env.TZ='America/New_York';

// Best case for an ordered scan: only one known cursor instant, no peak search.
function cursor(db,done) {
  const sum=point([],now);
  let page=0;
  function next() {
    if (page===db.root.count) return done(sum);
    db.read(page++,rows=>{
      for (const row of rows) {
        const p=point([row],now);
        sum.R+=p.R;
        sum.M+=p.M;
        sum.lo+=p.lo;
        sum.hi+=p.hi;
        sum.dose+=p.dose;
        sum.incomplete ||= p.incomplete;
      }
      next();
    });
  }
  next();
}

function heap() {
  global.gc();
  return process.memoryUsage().heapUsed;
}

console.log('rows,operation,reads,virtual_ms,median_cpu_us,p95_cpu_us,heap_before,heap_after');
for (const size of [0,128,129,1825,9125]) {
  const files=longLog(size);
  const original=new Map(files);
  const reference=point(all(files).value,now);
  for (const action of [readForecast,cursor]) {
    const cpu=[];
    const reads=new Set();
    const before=heap();
    for (let i=0;i<20;i++) {
      const t=process.cpuUsage();
      const state=start(files,null,(db,done)=>action(db,done,now));
      state.f.drain();
      const {user,system}=process.cpuUsage(t);
      cpu.push(user+system);
      assert.ifError(state.error);
      assert.ok(state.f.calls.every(c=>!c.write));
      reads.add(state.f.calls.length);
      const data=state.result.value;
      if (action===cursor) assert.deepEqual(data,reference);
      else if (size>128) assert.equal(data,null);
      else assert.deepEqual(point(data.rows,now),reference);
    }
    const after=heap();
    assert.equal(reads.size,1);
    const [count]=reads;
    cpu.sort((a,b)=>a-b);
    console.log([size,action.name,count,count*100,(cpu[9]+cpu[10])/2,cpu[18],before,after].join(','));
  }
  assert.deepEqual(files,original);
}
