import {test} from 'node:test';
import assert from 'node:assert/strict';
import {start,run,all,append} from '../../tools/journal-host.js';

test('C04 restart after every native operation has exactly one consistent generation',()=>{
  const base=new Map();
  run(base,1,append);
  const full=start(new Map(base),2,append);
  full.f.drain();
  assert.ok(full.result);
  for(let i=0;i<full.f.calls.length;i++) {
    for(const mode of ['after','full','torn']) {
      const files=new Map(base),s=start(files,2,append);
      for(let j=0;j<=i;j++) {
        s.f.dispatch();
        s.f.reply(j===i?mode:undefined);
      }
      const result=all(files);
      assert.ok([1,2].includes(result.seq));
      assert.deepEqual(result.value.map(x=>x.id),result.seq===2?[1,2]:[1]);
      if(s.result) assert.equal(result.seq,2);
      run(files,result.seq+1,append);
      assert.equal(all(files).value.length,result.seq+1);
    }
  }
});

test('C04 single damaged root recovers, corrupt pages and loss of both roots never look empty',()=>{
  const files=new Map();
  run(files,1,append);
  files.set('a','bad');
  assert.equal(all(files).recovered,true);
  run(files,2,append);
  assert.equal(files.get('a'),files.get('b'));
  for(const key of ['d0b']) {
    const corrupt=new Map(files);
    corrupt.set(key,'');
    assert.throws(()=>all(corrupt),/Damaged/);
    assert.throws(()=>run(corrupt,3,append));
  }
  files.delete('a'); files.delete('b');
  assert.throws(()=>all(files),/Missing roots/);
});

test('C04 interrupted first root never publishes staged rows',()=>{
  const files=new Map();
  const s=start(files,1,append);
  s.f.drain('torn',7);
  assert.ok(s.error);
  assert.equal(all(files).seq,0);
  run(files,1,append);
  assert.equal(all(files).value.length,1);
});

test('C05 repeated command, rapid tap and lost ack are idempotent',async()=>{
  const {transaction}=await import('../../src/storage/store.js');
  const files=new Map();
  const s=start(files,1,append);
  assert.equal(transaction(s.queue,1,append,()=>assert.fail()),false);
  s.f.drain();
  assert.throws(()=>run(files,1,append),/stale/);
  const two=start(files,2,append);
  two.f.drain('full',9);
  assert.ok(two.error);
  assert.equal(all(files).seq,2);
  assert.throws(()=>run(files,2,append),/stale/);
  assert.deepEqual(all(files).value.map(x=>x.id),[1,2]);
  const attempt=start(files,3,append);
  attempt.f.drain('full',4);
  assert.ok(attempt.error);
  run(files,3,append);
  assert.equal(all(files).value.length,3);
});

test('C11 damaged or absent derivative index rebuilds only to the exact committed hash',()=>{
  const files=new Map();
  run(files,1,append);
  run(files,2,append);
  const expected=all(files).value;
  files.set('i0b','bad');
  assert.deepEqual(all(files).value,expected);
  files.delete('i0b');
  assert.deepEqual(all(files).value,expected);
  files.delete('d0b');
  assert.throws(()=>all(files),/Damaged/);
});

test('C12 recover any interrupted first save, refuse orphan data when all roots and marker are gone',()=>{
  const base=new Map();
  const full=start(base,1,append);
  full.f.drain();
  for(let i=0;i<full.f.calls.length;i++) {
    for(const mode of ['after','full','torn']) {
      const files=new Map(),s=start(files,1,append);
      for(let j=0;j<=i;j++) {
        s.f.dispatch();
        s.f.reply(j===i?mode:undefined);
      }
      const result=all(files);
      if(result.seq===0) run(files,1,append);
      assert.deepEqual(all(files).value.map(d=>d.id),[1]);
    }
  }
  for(const key of ['a','b','started']) base.delete(key);
  const original=new Map(base);
  assert.throws(()=>run(base,1,append),/Missing roots/);
  assert.deepEqual(base,original);
});
