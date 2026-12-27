import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import split from '../fixtures/update27.json' with {type:'json'};
import {fakeFile} from '../../tools/fake-file.js';
import {screen,tap} from '../../tools/watch-host.js';
import {all,run} from '../../tools/journal-host.js';
import {pack,unpack} from '../../src/storage/records.js';

const markers=day=>['regularity','daily'].map(type=>({type,level:7,day}));
const doses=[[4,80],[5,90],[6,80],[7,90],[8,80],[9,90]];

test('H03 Lite entry keeps the v27 file namespace',()=>{
  const app=readFileSync('wearable/entry/src/main/js/MainAbility/app.js','utf8');
  const entry=runInNewContext(app.replace(/^import .*\n/,'').replace('export default','var app =')+'\napp',{
    runtime:(file,later,clear,prefix)=>prefix
  });
  assert.equal(entry.journal(),'cf16_');
});

// #23 after writing A, before B. Both page/index generations are present.
for (const state of ['before A','after A','complete','prior awards']) {
  test('H03 open v27 files on v34, log day seven and restart: '+state,()=>{
    const files=new Map(Object.entries(split));
    const old=unpack(split.a,'root').value;
    const prior=state==='prior awards';
    const missing=state==='before A';
    if (missing) files.set('a',split.b);
    // v27 could store markers but did not yet issue them.
    if (prior) files.set('a',pack('root',9,{...old,awards:markers(20251220)}));
    if (prior || state==='complete') files.set('b',files.get('a'));

    const f=fakeFile(files);
    const clock={now:new Date(2026,0,7,12).getTime()};
    const root=()=>run(files,null,(db,done)=>done(db.root)).value;
    const rows=()=>all(files).value.map(d=>[d.id,d.mg]);
    const expected=missing?doses.slice(0,5):doses.slice();
    const before=new Map(files);
    const p=screen(f,clock);
    assert.equal(p.title,'Today 0 / 200 mg');
    assert.deepEqual(rows(),expected);
    assert.deepEqual(files,before);
    assert.equal(f.calls.some(c=>c.write),false);
    tap(f,p,5);
    p.onDestroy();
    const slot=missing?'b':'a';
    const writes=['d0'+slot,'i0'+slot,'a','b'];
    if (state==='after A') writes.unshift('b');
    assert.deepEqual(f.calls.filter(c=>c.write).map(c=>c.key),writes);
    expected.push([missing?9:10,100]);
    assert.deepEqual(rows(),expected);
    assert.equal(files.get('a'),files.get('b'));
    assert.equal(root().pendingDay,20260107);

    clock.now=new Date(2026,0,8,12).getTime();
    const saved=new Map(files);
    f.calls.length=0;
    screen(f,clock).onDestroy();
    const awards=missing?[]:markers(prior?20251220:20260107);
    assert.deepEqual(root().awards,awards);
    if (missing || prior) {
      assert.deepEqual(files,saved);
      assert.equal(f.calls.some(c=>c.write),false);
    } else assert.deepEqual(f.calls.filter(c=>c.write).map(c=>c.key),['a','b']);

    const settled=new Map(files);
    f.calls.length=0;
    const reopened=screen(f,clock);
    if (awards.length) {
      tap(f,reopened,2,16,2);
      assert.equal(reopened.route,'awards');
    }
    reopened.onDestroy();
    assert.deepEqual(files,settled);
    assert.equal(f.calls.some(c=>c.write),false);
    assert.deepEqual(rows(),expected);
    const current=root();
    for (const key of ['profiles','recipes','favorites']) assert.deepEqual(current[key],old[key]);
  });
}
