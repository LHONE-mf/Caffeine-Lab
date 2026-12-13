import {test} from 'node:test';
import assert from 'node:assert/strict';
import {add,repeat,undo} from '../src/journal.js';
import {defaults,saveProfile} from '../src/settings.js';
import {sample,run,all} from '../tools/journal-host.js';

function setup() {
  const files=new Map();
  run(files,1,(db,done)=>add(db,{...sample(1),name:'10:00'},36000000,60,36000000,done));
  run(files,2,(db,done)=>add(db,{...sample(2),name:'09:00'},32400000,0,36000000,done));
  run(files,3,(db,done)=>{saveProfile(db,40000000,{...defaults(),eliminationHalfLifeHours:8});done();});
  return files;
}

test('C07 J01 repeat by intake time, undo by registration order',()=>{
  const files=setup();
  const again=run(files,4,(db,done)=>repeat(db,50000000,-300,done)).value;
  assert.equal(again.name,'10:00');
  assert.equal(again.eliminationHalfLifeHours,8);
  assert.equal(again.hi,null);
  assert.equal(again.offset,-300);
  assert.equal(run(files,5,undo).value.id,4);
  assert.equal(run(files,6,undo).value.name,'09:00');
  assert.equal(all(files).value[0].eliminationHalfLifeHours,5);
  assert.throws(()=>run(files,7,(db,done)=>add(db,sample(1),50,0,40,done)),/Future/);
});
