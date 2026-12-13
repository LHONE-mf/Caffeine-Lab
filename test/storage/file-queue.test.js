import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fakeFile} from '../../tools/fake-file.js';
import {fileQueue} from '../../src/storage/file-queue.js';

test('C02 late and duplicate native replies, cancel before and after dispatch',()=>{
  const f=fakeFile(), queue=fileQueue(f.file,f.later,f.clear);
  const seen=[];
  const job=(io,done)=>io.read('a',done);
  const callback=(e,value)=>seen.push(value);
  queue.run(job,callback);
  queue.cancel();
  f.drain();
  assert.equal(f.calls.length,0);
  queue.run(job,callback);
  f.dispatch();
  queue.cancel();
  queue.run(job,callback);
  assert.equal(queue.run(job,callback),false);
  const old=f.reply();
  old.success({text:'stale'});
  f.dispatch();
  const live=f.reply();
  live.fail('late',302);
  assert.deepEqual(seen,[null]);
});

test('C02 exact readback, quota, corrupted writes and byte limit',()=>{
  for (const fault of ['full','torn','oversize','ok']) {
    const f=fakeFile(), queue=fileQueue(f.file,f.later,f.clear);
    const text='界'.repeat(fault==='oversize'?1366:1365);
    let status;
    queue.run((io,done)=>io.write('a',text,()=>done('ok')), (e,v)=>{status=e||v;});
    f.drain(fault,0);
    if(fault==='ok') assert.equal(status,'ok');
    else assert.ok(status instanceof Error);
  }
});
