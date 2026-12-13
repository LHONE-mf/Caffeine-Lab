import {run,start,sample} from './journal-host.js';
import {add} from '../src/storage/journal.js';
import {home} from '../src/storage/summary.js';
import assert from 'node:assert/strict';
const limit=Number(process.argv[2] || 100000);
const files=new Map();
for (let i=0;i<=limit;i++) {
 const at=Date.UTC(1969,0,1)+i*17280000;
 if(i) run(files,i,(db,done)=>add(db,sample(i),at,0,at,done));
 if([0,35,1825,9125,18250,100000].includes(i)) {
  const x=start(files,null,(db,done)=>home(db,at,0,done));x.f.drain();
  if (x.error) throw x.error;
  assert.equal(x.result.seq,i);
  console.log(i,'records, files',files.size,'root bytes',Buffer.byteLength(files.get('a')||''),'startup calls',x.f.calls.length, x.result.value);
 }
}
const inspected=run(files,null,(db,done)=>{
  let seen=0;
  let p=0;
  function step() {
    if(p===db.root.count) { done(seen);return; }
    db.read(p++,rows=>{
      for(const row of rows) {
        assert.equal(row.id,++seen);
        assert.equal(row.at,Date.UTC(1969,0,1)+seen*17280000);
        assert.equal(row.mg,80);
        assert.equal(row.hi,null);
      }
      step();
    });
  }
  step();
});
assert.equal(inspected.value,limit);
console.log('PASS: all records streamed in order after reopen',limit);
