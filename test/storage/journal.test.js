import {test} from 'node:test';
import assert from 'node:assert/strict';
import {add,repeat,undo,edit,removeRecord,removeDay,clearData} from '../../src/storage/journal.js';
import {defaults,saveProfile} from '../../src/storage/settings.js';
import {sample,run,all,interruptEvery} from '../../tools/journal-host.js';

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

test('C08 J02 month change at each interruption preserves exactly one ID',()=>{
  const base=setup();
  const old=all(base).value[0];
  const at=Date.UTC(1970,1,1);
  const move=(db,done)=>edit(db,0,1,{...old,at},at,done);
  interruptEvery(base,4,move,(files,acked)=>{
    const rows=all(files).value;
    assert.equal(rows.length,2);
    const matches=rows.filter(d=>d.id===1);
    assert.equal(matches.length,1);
    if(acked) assert.equal(matches[0].at,at);
    assert.ok([at,old.at].includes(matches[0].at));
  });
  run(base,4,move);
  assert.equal(all(base).value.find(d=>d.id===1).eliminationHalfLifeHours,8);
  assert.equal(run(base,5,undo).value.id,2);
  assert.throws(()=>run(base,6,(db,done)=>edit(db,0,1,old,at,done)),/Stale/);
});

test('C08 quantity-only edit keeps kinetics, moving across saved midnight uses new month',()=>{
  const files=setup();
  const old=all(files).value[0];
  run(files,4,(db,done)=>edit(db,0,1,{...old,portion:2,eliminationHalfLifeHours:3},50000000,done));
  assert.equal(all(files).value[0].eliminationHalfLifeHours,5);
  run(files,5,(db,done)=>edit(db,0,1,{...old,offset:-720},50000000,done));
  assert.equal(all(files).value.find(d=>d.id===1).day,19691231);
});

test('C09 explicit reset scopes and interruption before/after deletion commit',()=>{
  const base=setup();
  run(base,4,(db,done)=>{db.root.awards=[7]; db.root.recipes=['copy'];done();});
  const clear=(db,done)=>clearData(db,'history',true,50000000,0,done);
  assert.throws(()=>run(base,5,(db,done)=>clearData(db,'all',false,50000000,0,done)));
  interruptEvery(base,5,clear,(files,acked)=>{
    const state=all(files);
    assert.equal(state.value.length,state.seq===5?0:2);
    if(acked) assert.equal(state.seq,5);
    if(state.seq===5) {
      run(files,6,(db,done)=>add(db,sample(6),0,0,0,done));
      assert.deepEqual(all(files).value.map(d=>d.id),[6]);
    }
  });
  run(base,5,clear);
  const read=()=>run(base,null,(db,done)=>done(db.root)).value;
  assert.deepEqual(read().awards,[7]);
  assert.equal(read().profiles.length,1);
  assert.deepEqual(read().recipes,['copy']);
  assert.ok(!base.has('d0a') && !base.has('d0b'));
  base.set('a','torn');
  assert.equal(all(base).value.length,0);
  run(base,6,(db,done)=>clearData(db,'all',true,60000000,0,done));
  assert.deepEqual([read().profiles,read().awards,read().recipes],[[],[],[]]);
});

test('C09 single deletion and confirmed day removal do not restore after restart',()=>{
  const files=setup();
  run(files,4,(db,done)=>removeRecord(db,0,1,done));
  assert.equal(all(files).value[0].id,2);
  assert.throws(()=>run(files,5,(db,done)=>removeDay(db,19700101,false,done)));
  run(files,5,(db,done)=>removeDay(db,19700101,true,done));
  files.delete('b');
  assert.deepEqual(all(files).value,[]);
});

test('C09 profile reset retains prior intervals and journal',async()=>{
  const {resetProfile}=await import('../../src/storage/journal.js');
  const {profileAt}=await import('../../src/storage/settings.js');
  const files=setup();
  run(files,4,(db,done)=>resetProfile(db,50000000,true,done));
  const root=run(files,null,(db,done)=>done(db.root)).value;
  assert.equal(profileAt(root,49000000).eliminationHalfLifeHours,8);
  assert.deepEqual(profileAt(root,51000000),defaults());
  assert.equal(all(files).value.length,2);
});
