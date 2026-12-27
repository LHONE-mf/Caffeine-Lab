import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from '../../tools/p7/gt6/fixture.js';
import {fakeFile} from '../../tools/fake-file.js';
import {all,run} from '../../tools/journal-host.js';
import {readStatistics} from '../../src/storage/statistics.js';
import {pack,unpack} from '../../src/storage/records.js';

process.env.TZ='America/New_York';
const now=Date.UTC(2025,11,31,12);
function prepare(files,size,at=now,fault) {
  const f=fakeFile(files);
  const api={};
  for (const op of Object.keys(f.file)) api[op]=args=>{
    assert(args.uri.startsWith('internal://app/gt6t_'));
    f.file[op]({...args,uri:args.uri.replace('gt6t_','cl2_')});
  };
  let result;
  fixture(api,f.later,f.clear,size,at,(error,value)=>{result={error,value};});
  f.drain(fault,0);
  assert(result);
  return result;
}

test('GT6 TEST reset, independent local calendar, ID and completed year checks',()=>{
  const files=new Map();
  for (const size of [1825,9125,0]) {
    const expected={size,end:Date.UTC(2025,11,31)/86400000,count:size,total:40*size,last:size,state:'BASE'};
    assert.deepEqual(prepare(files,size).value,expected);
    assert.deepEqual(prepare(files,null).value,expected);
    assert.equal(files.get('a'),files.get('b'));
    const rows=all(files).value;
    assert.equal(rows.length,size);
    for (let i=0;i<size;i++) {
      const row=rows[i];
      const time=new Date(2025,11,31-size/5+Math.floor(i/5),[8,11,14,17,20][i%5],30);
      assert.deepEqual([row.id,row.at,row.offset,row.mg],[i+1,+time,-time.getTimezoneOffset(),20*(i%5)]);
    }
    const {stats}=run(files,null,(db,done)=>readStatistics(db,{now,offset:-300,period:'year'},done)).value;
    assert.equal(stats.current.recordedMg,size?72800:0);
    assert.equal(stats.current.averageMg,size?200:null);
    assert.equal(prepare(files,null,now+86400000).error,'STALE');
  }
});

test('GT6 TEST refuses foreign, changed, damaged or unreadable data before reset',()=>{
  const baseline=new Map();
  assert.equal(prepare(baseline,1825).error,null);
  for (const mutate of [
    files=>files.delete('a'),
    files=>files.set('d0a','broken'),
    files=>run(files,10002,(db,done)=>{db.root.favorites=['abc'];done();}),
    files=>{
      const {seq,value}=unpack(files.get('a'),'root');
      delete value.test;
      files.set('a',pack('root',seq,value));
      files.set('b',files.get('a'));
    }
  ]) {
    const files=new Map(baseline);
    mutate(files);
    const before=new Map(files);
    assert(prepare(files,0).error);
    assert.deepEqual(files,before);
  }
  const empty=new Map();
  assert.equal(prepare(empty,0,now,'full').error,'RA-302');
  assert.equal(empty.size,0);
});
