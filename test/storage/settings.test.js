import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults,profileAt,saveProfile} from '../../src/settings.js';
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
