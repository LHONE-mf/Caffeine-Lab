// node --expose-gc tools/profile-long-log.js
import assert from 'node:assert/strict';
import {fakeFile} from './fake-file.js';
import {watchPage,tap} from './watch-host.js';
import {longLog,now} from './long-log.js';

process.env.TZ='America/New_York';

function trial(files,empty,measure) {
  const f=fakeFile(new Map(files));
  let frame,page,strokes=0;
  const {later,clear}=f;
  f.later=(fn,ms)=>{
    if (ms===100) return later(fn,ms);
    assert.equal(ms,250);
    frame=fn;
    return -1;
  };
  f.clear=id=>{if(id===-1) frame=null;else clear(id);};
  function ready() {
    while (page.busy) {f.dispatch();f.reply();}
  }
  measure('launch',()=>{
    page=watchPage(f,{now});
    page.onShow();
    ready();
  },f);
  assert.equal(page.route,'home');
  assert.equal(f.calls.length,empty?2:4);
  f.drain();
  tap(f,page,12);
  measure('transition',()=>tap(f,page,2),f);
  assert.equal(page.route,'history');
  tap(f,page,16,11);
  measure('year',()=>tap(f,page,11),f);
  assert.match(page.note,/^Year/);
  assert.equal(page.value,empty?'—':'200 mg/day');
  tap(f,page,10,10,12);
  const ctx={fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){strokes++;}};
  page.$refs={plot:{getContext:()=>ctx}};
  measure(empty?'graph':'graph-dense',()=>{
    tap(f,page,9);
    if (frame) frame();
  },f);
  assert.equal(page.route,empty?'graph':'dense');
  assert.equal(strokes,empty?2:0);
  assert.ok(f.calls.every(c=>!c.write));
  if (empty) {
    page.plotTap({globalX:289});
    f.drain();
    frame();
    const title=page.title;
    page.plotTap({globalX:289});
    assert.notEqual(page.title,title);
  }
  delete page.$refs;
  tap(f,page,10,12);
  measure('write',()=>{page.k4();ready();},f);
  assert.equal(page.note,'Saved');
  assert.match(page.title,/Today 60 /);
  assert.equal(f.calls.filter(c=>c.write).length,4);
  assert.equal(f.files.get('a'),f.files.get('b'));
  page.onDestroy();
}

function heap() {
  global.gc();
  return process.memoryUsage().heapUsed;
}

console.log('records,operation,reads,writes,queue_ms,frame_ms,median_cpu_us,p95_cpu_us,cpu_us_1_to_20');
for (const size of [0,1825,9125]) {
  const files=longLog(size);
  const samples=new Map();
  function measure(name,action,f) {
    const start=f.calls.length;
    const before=process.cpuUsage();
    action();
    const {user,system}=process.cpuUsage(before);
    const calls=f.calls.slice(start);
    const writes=calls.filter(c=>c.write).length;
    const key=[size,name,calls.length-writes,writes,calls.length*100,name==='graph'?250:0].join(',');
    if (!samples.has(key)) samples.set(key,[]);
    samples.get(key).push(user+system);
  }
  const initial=heap();
  for (let i=0;i<20;i++) trial(files,size===0,measure);
  const final=heap();
  console.error(size,'heapUsed bytes',initial,final);
  assert.equal(samples.size,5);
  for (const [key,values] of samples) {
    assert.equal(values.length,20);
    const sorted=values.slice().sort((a,b)=>a-b);
    console.log([key,(sorted[9]+sorted[10])/2,sorted[18],values.join(' ')].join(','));
  }
}
