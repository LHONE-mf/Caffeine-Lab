import test from 'node:test';
import assert from 'node:assert/strict';
import {fakeFile} from '../../tools/fake-file.js';
import {screen,tap} from '../../tools/watch-host.js';
import {longLog,now} from '../../tools/long-log.js';
import {run,sample} from '../../tools/journal-host.js';
import {add,undo,clearData,edit,removeRecord} from '../../src/storage/journal.js';
import {readStatistics} from '../../src/storage/statistics.js';
import {lastDrinkDays} from '../../src/statistics/last-drink-time.js';

process.env.TZ='America/New_York';

test('G07 a warm year must surface failed or damaged pages even with identical roots',()=>{
  const files=longLog(25);
  const f=fakeFile(files);
  const page=screen(f,{now});
  tap(f,page,12,2,16,11,11);
  const year=[page.note,page.value,page.b4];
  assert.equal(page.value,'200 mg/day');
  tap(f,page,11,11);
  f.calls.length=0;
  page.k11();
  f.drain('full',3);
  assert.deepEqual([page.note,page.value,page.b0],['Error','—','Retry read']);
  const key=f.calls[3].key;
  assert.match(key,/^d/);
  const text=files.get(key);
  files.set(key,text.slice(0,-1));
  tap(f,page,0);
  assert.deepEqual([page.note,page.value,page.b4],['Error','—','']);
  files.set(key,text);
  tap(f,page,0);
  assert.deepEqual([page.note,page.value,page.b4],year);
  assert.ok(f.calls.every(c=>!c.write));
  page.onDestroy();
});

test('G07 yearly last drink follows saved wall time, changes, undo, recovery and reset',()=>{
  const files=longLog(0);
  let seq=1;
  const write=action=>run(files,++seq,action);
  function year(time=now,offset=-300) {
    const last=lastDrinkDays();
    const result=run(files,null,(db,done)=>readStatistics(db,{
      period:'year',now:time,offset,goals:true,include:last.include
    },done));
    return {...result.value,last:last.finish()};
  }
  const empty=year();
  const first=Date.UTC(2025,10,2,5,50),second=first+30*60000;
  function log(at,offset) {
    write((db,done)=>add(db,sample(seq,at),at,offset,now,done));
  }
  log(first,-240);
  const one=year();
  assert.equal(one.last.minute,110);
  log(second,-300);
  const two=year();
  assert.equal(two.last.minute,80);
  assert.equal(year(second,-300).last.days,0);
  assert.equal(year(now+8*3600000,540).last.days,0);
  write(undo);
  assert.deepEqual(year(),one);
  log(second,-300);
  assert.deepEqual(year(),two);
  const id=seq;
  write((db,done)=>edit(db,0,id,{...sample(id,first),offset:-300},now,done));
  assert.equal(year().last.minute,50);
  write((db,done)=>removeRecord(db,0,id,done));
  assert.deepEqual(year(),one);
  files.set('a','broken');
  assert.deepEqual(year(),one);
  for (const mode of ['history','all']) {
    write((db,done)=>clearData(db,mode,true,now,-300,done));
    assert.deepEqual(year(),empty);
    if (mode==='history') log(first,-240);
  }
});
