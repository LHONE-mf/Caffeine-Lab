import {test} from 'node:test';
import assert from 'node:assert/strict';
import {all,append,run,interruptEvery} from '../../tools/journal-host.js';
import {pack,unpack} from '../../src/storage/records.js';
import {defaults,profileAt} from '../../src/storage/settings.js';

function oldFiles(schema) {
  const files=new Map();
  run(files,1,append);
  const root=unpack(files.get('a'),'root').value;
  delete root.profiles;
  root.schema=schema;
  root.settings={...defaults(),massKg:63};
  root.settingsAt=1;
  files.set('a',pack('root',1,root));
  files.set('b',files.get('a'));
  return files;
}
test('C10 read-only schema 1 migration, publish on next verified mutation',()=>{
  const base=oldFiles(1);
  const original=new Map(base);
  const profile=files=>run(files,null,(db,done)=>done(profileAt(db.root,10))).value;
  assert.equal(profile(base).massKg,63);
  assert.deepEqual(base,original);
  interruptEvery(base,2,append,(files,acked)=>{
    assert.equal(profile(files).massKg,63);
    const r=all(files);
    assert.deepEqual(r.value.map(d=>d.id),r.seq===1?[1]:[1,2]);
    assert.equal(files.get('d0a'),original.get('d0a'));
    if(acked) assert.equal(r.seq,2);
  });
  run(base,2,append);
  assert.equal(unpack(base.get('a'),'root').value.schema,2);
  assert.equal(all(base).migrated,false);
});
test('C10 never downgrade an unknown layout or fabricate an empty journal',()=>{
  const base=oldFiles(3);
  base.set('b',oldFiles(1).get('b'));
  const original=new Map(base);
  assert.throws(()=>all(base),/Unsupported/);
  assert.throws(()=>run(base,2,append),/Unsupported/);
  assert.deepEqual(base,original);
});
