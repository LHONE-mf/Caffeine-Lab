// Build-only. Serialize the same two local days used by the accepted Preview.
import { add } from '../src/storage/journal.js';
import { defaults, saveProfile } from '../src/storage/settings.js';
import { storedDose } from '../src/dose.js';
import { run } from './journal-host.js';

const files = new Map();
run(files,1,(db,done)=>{
  saveProfile(db,Date.UTC(2026,11,7,11),{...defaults(),dayGoal:{unit:'mg',value:200}});
  done();
});
for (const [seq,day,mg] of [[2,7,60],[3,15,100]]) {
  const at = Date.UTC(2026,11,day,12);
  run(files,seq,(db,done)=>add(db,{
    ...storedDose(mg),name:mg+' mg',source:'manual',portion:1,drinkId:'manual'
  },at,0,at,done));
}
run(files,4,(db,done)=>{
  delete db.root.roll;
  db.root.awards=[{type:'regularity',level:7,day:20261214}];
  done();
});
const root = JSON.parse(files.get('a'))[0][3];
const [generation] = root.blocks[0];
const index = 'i0'+(generation<0?'b':'a');
const page = 'd0'+(JSON.parse(files.get(index))[0][3][0][1]<0?'b':'a');
const state = Object.fromEntries(['a',index,page].map(key=>[key,files.get(key)]));
process.stdout.write('export const files='+JSON.stringify(state)+';\n');
