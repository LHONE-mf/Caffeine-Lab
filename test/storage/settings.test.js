import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults,profileAt,saveProfile} from '../../src/storage/settings.js';
import {run} from '../../tools/journal-host.js';

test('C06 restart restores historical mass, vd, goals, kinetics and weekly hours',()=>{
  const files=new Map();
  const p={...defaults(),massKg:70,vdLitresPerKg:0.8,eliminationHalfLifeHours:8,
    dayGoal:{value:3,unit:'mg/kg'},sleepGoal:{value:25,unit:'mg'},sleep:[0,1,2,3,4,5,1439]};
  run(files,1,(db,done)=>{saveProfile(db,10,p);done();});
  run(files,2,(db,done)=>{saveProfile(db,20,defaults());done();});
  const read=t=>run(files,null,(db,done)=>done(profileAt(db.root,t))).value;
  assert.deepEqual(read(9),defaults());
  assert.deepEqual(read(10),p);
  assert.deepEqual(read(20),defaults());
  for(const bad of [{massKg:0},{sleep:[0]},{dayGoal:{unit:'mg',value:NaN}},{sleepGoal:{unit:'mg',value:0.2}}]) {
    assert.throws(()=>run(files,3,(db,done)=>{saveProfile(db,30,{...p,...bad});done();}));
  }
  assert.deepEqual(read(10),p);
});

test('C12 archived settings are paged, historical add uses old kinetics, full reset cleans archive',async()=>{
  const {add,clearData}=await import('../../src/storage/journal.js');
  const {sample}=await import('../../tools/journal-host.js');
  const files=new Map();
  for(let i=1;i<=120;i++) {
    run(files,i,(db,done)=>{
      saveProfile(db,i,{...defaults(),massKg:i+50,eliminationHalfLifeHours:i===2?3:8});
      done();
    });
  }
  assert.ok(files.has('p0'));
  const read=t=>run(files,null,(db,done)=>db.lookup(t,done)).value;
  for(let i=1;i<=120;i++) assert.equal(read(i).massKg,50+i);
  assert.equal(read(0).massKg,null);
  assert.equal(run(files,121,(db,done)=>add(db,sample(1),2,0,120,done)).value.eliminationHalfLifeHours,3);
  run(files,122,(db,done)=>clearData(db,'all',true,122,0,done));
  assert.equal(read(120).massKg,null);
  assert.ok(!files.has('p0'));
});
