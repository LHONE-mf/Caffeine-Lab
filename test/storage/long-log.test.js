import test from 'node:test';
import assert from 'node:assert/strict';
import {all,run,start} from '../../tools/journal-host.js';
import {fakeFile} from '../../tools/fake-file.js';
import {screen} from '../../tools/watch-host.js';
import {awards,longLog,now} from '../../tools/long-log.js';
import {readStatistics} from '../../src/storage/statistics.js';
import {unpack} from '../../src/storage/records.js';
import {daily} from '../../src/storage/summary.js';
import {windowOf} from '../../src/watch/history.js';
import {edit,removeRecord} from '../../src/storage/journal.js';

process.env.TZ='America/New_York';

for (const size of [0,1825,9125]) test('G07 saved dates, pages and corrections at '+size,()=>{
  const files=longLog(size);
  const read=action=>run(files,null,action).value;
  const day=date=>read((db,done)=>daily(db,date,done));
  function history(date,cursor=null,direction=1) {
    const state=start(files,null,(db,done)=>windowOf(db,date,cursor,direction,done));
    state.f.drain();
    assert.ifError(state.error);
    const pages=state.f.calls.filter(c=>c.key.startsWith('d'));
    assert.equal(new Set(pages.map(c=>c.key.slice(0,-1))).size,pages.length);
    for (const {key} of pages) {
      const first=unpack(files.get(key),key.slice(0,-1)).value[0];
      assert.equal(Math.floor(first[3]/100),Math.floor(date/100));
    }
    return state.result.value;
  }
  const before=new Map(files);
  function year(offset=-300,time=now) {
    const state=start(files,null,(db,done)=>readStatistics(db,{period:'year',now:time,offset,goals:true},done));
    state.f.drain();
    assert.ifError(state.error);
    const calls=state.f.calls;
    assert.ok(calls.every(c=>!c.write));
    const pages=calls.filter(c=>c.key.startsWith('d')).map(c=>c.key.slice(0,-1));
    assert.equal(new Set(pages).size,pages.length);
    return {pages,...state.result.value};
  }
  const result=year();
  const days=size?364:0;
  assert.deepEqual(result.stats.current,{days,emptyDays:0,recordedMg:days*200,averageMg:size?200:null});
  assert.equal(result.regularity,size?365:0);
  assert.deepEqual(result.awarded,size?awards:[]);
  assert.deepEqual(files,before);
  if (!size) {
    assert.deepEqual(result.pages,[]);
    assert.equal(result.stats.comparison,null);
    return;
  }
  assert.deepEqual(result.goal,{eligibleDays:183,withinDays:183,noGoalDays:181,emptyDays:0,percent:100});
  assert.equal(result.daily,183);
  assert.deepEqual(year(540).stats,result.stats);
  assert.equal(year(540,now+8*3600000).stats.current.days,0);
  assert.equal(year(-300,now+8*3600000).stats.current.days,364);

  // Independent full read only in the oracle. Compare every selected page.
  const expected=read((db,done)=>{
    const pages=[];
    function step(i) {
      if (i===db.root.count) return done(pages);
      db.read(i,rows=>{
        if (rows[0].day>=20240101) pages.push('d'+i);
        step(i+1);
      });
    }
    step(0);
  });
  assert.deepEqual(result.pages,expected);
  if (size===9125) {
    assert.ok(expected.length<read((db,done)=>done(db.root.count))/2);
    assert.equal(result.stats.comparison.previous.recordedMg,364*200);
    assert.deepEqual(day(20240229),{mg:200,count:5});
  } else assert.equal(result.stats.comparison,null);

  for (const date of [20250309,20251102]) {
    const first=history(date);
    const second=history(date,first.rows[2]);
    assert.deepEqual([first.rows.length,first.older,second.rows.length,second.older],[3,true,2,false]);
    assert.deepEqual(history(date,second.rows[0],-1).rows,first.rows);
    const rows=first.rows.concat(second.rows);
    assert.deepEqual(rows.map(d=>d.mg),[80,60,40,20,0]);
    assert.deepEqual(rows.slice(-3).map(d=>new Date(d.at+d.offset*60000).getUTCHours()),
      date===20250309?[3,1,0]:[2,1,1]);
    assert.deepEqual(rows.map(d=>d.offset),date===20250309?[-240,-240,-240,-300,-300]:[-300,-300,-300,-300,-240]);
    assert.deepEqual(day(date),{mg:200,count:5});
  }
  assert.deepEqual(files,before);
  const f=fakeFile(files);
  let controller;
  const page=screen(f,{now,capture:app=>{controller=app;}});
  function change(action) {
    f.calls.length=0;
    controller.event(page,'write',action);
    while (page.busy) {f.dispatch();f.reply();}
    assert.equal(page.note,'Saved');
    const writes=f.calls.filter(c=>c.write);
    assert.deepEqual(writes.slice(-2).map(c=>c.key),['a','b']);
    console.log(size,'correction calls',f.calls.length,'writes',writes.length);
    f.drain();
  }
  const old=history(20241231).rows[0];
  const moved={...old,offset:0,mg:90,lo:90,hi:90};
  change((db,done)=>edit(db,old.page,old.id,moved,now,done));
  assert.deepEqual(day(20241231),{mg:120,count:4});
  assert.deepEqual(day(20250101),{mg:290,count:6});
  const after=year();
  assert.equal(after.stats.current.recordedMg,364*200+90);
  assert.deepEqual(after.awarded,awards);
  const tail=history(20250101);
  const corrected=history(20250101,tail.rows[2]).rows.at(-1);
  assert.equal(corrected.id,old.id);
  assert.notEqual(corrected.page,old.page);
  change((db,done)=>removeRecord(db,corrected.page,old.id,done));
  assert.deepEqual(day(20250101),{mg:200,count:5});
  assert.deepEqual(year().stats,result.stats);
  page.onDestroy();
  f.calls.length=0;
  for (let i=0;i<2;i++) {
    const page=screen(f,{now});
    assert.equal(page.route,'home');
    page.onDestroy();
    assert.deepEqual(year().awarded,awards);
  }
  assert.ok(f.calls.every(c=>!c.write));
  assert.deepEqual(all(files).value.map(d=>d.id),Array.from({length:size},(_,i)=>i+1).filter(id=>id!==old.id));
});
