import assert from 'node:assert/strict';
import {fakeFile} from '../fake-file.js';
import {run} from '../journal-host.js';
import {screen} from '../watch-host.js';
import {awards,longLog,now} from '../long-log.js';
import {correction} from './roll-probe.js';
import {windowOf} from '../../src/watch/history.js';
import {rebuildSummary} from '../../src/storage/summary.js';

process.env.TZ='America/New_York';

function trial(base,probe,samples) {
  const f=fakeFile(new Map(base));
  let controller;
  const page=screen(f,{now,capture:app=>{controller=app;}});
  const read=action=>run(f.files,null,action).value;
  const history=(day,cursor)=>read((db,done)=>windowOf(db,day,cursor,1,done)).rows;
  function change(old,fields) {
    const action=correction(old,fields,probe);
    f.calls.length=0;
    const before=process.cpuUsage();
    controller.event(page,'write',action);
    while (page.busy) {f.dispatch();f.reply();}
    const {user,system}=process.cpuUsage(before);
    assert.equal(page.note,'Saved');
    const pages=new Set(f.calls.filter(c=>!c.write && c.key.startsWith('d')).map(c=>c.key.slice(0,-1)));
    const writes=f.calls.filter(c=>c.write).length;
    const key=[probe?'probe':'source',fields?'edit':'delete',pages.size,f.calls.length-writes,writes,f.calls.length*100].join(',');
    if (!samples.has(key)) samples.set(key,[]);
    samples.get(key).push(user+system);
    assert.equal(f.files.get('a'),f.files.get('b'));
    const root=read((db,done)=>done(db.root));
    assert.deepEqual(root.roll,read(rebuildSummary));
    assert.deepEqual(root.awards,awards);
    f.drain();
  }
  const old=history(20241231)[0];
  change(old,{...old,offset:0,mg:90,lo:90,hi:90});
  const moved=history(20250101,history(20250101)[2]).at(-1);
  assert.equal(moved.id,old.id);
  change(moved,null);
  page.onDestroy();
}

console.log('records,mode,operation,unique_pages_read,reads,writes,queue_ms,median_cpu_us,p95_cpu_us,cpu_us_1_to_20');
for (const size of [1825,9125]) {
  const base=longLog(size),samples=new Map();
  for (let i=0;i<20;i++) {
    trial(base,i%2===0,samples);
    trial(base,i%2!==0,samples);
  }
  assert.equal(samples.size,4);
  for (const [key,values] of samples) {
    assert.equal(values.length,20);
    const sorted=values.slice().sort((a,b)=>a-b);
    console.log([size,key,(sorted[9]+sorted[10])/2,sorted[18],...values].join(','));
  }
}
