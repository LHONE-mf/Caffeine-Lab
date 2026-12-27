// Run from the candidate with --expose-gc and the path to a clean #31 worktree.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {longLog,now} from '../long-log.js';
import {fakeFile} from '../fake-file.js';

process.env.TZ='America/New_York';
async function version(root) {
  const load=file=>import(pathToFileURL(resolve(root,file)));
  const {screen,tap}=await load('tools/watch-host.js');
  const {lastDrinkDays}=await load('src/statistics/last-drink-time.js');
  const {readStatistics}=await load('src/storage/statistics.js');
  const {run}=await load('tools/journal-host.js');
  function summary(files) {
    const last=lastDrinkDays();
    const result=run(files,null,(db,done)=>readStatistics(db,{
      period:'year',now,offset:-300,goals:true,include:last.include
    },done));
    return {result,time:last.finish()};
  }
  function trial(files,samples) {
    const f=fakeFile(new Map(files));
    const page=screen(f,{now});
    tap(f,page,12,2,16,11);
    for (const phase of ['cold','warm']) {
      f.calls.length=0;
      const before=process.cpuUsage();
      tap(f,page,11);
      const {user,system}=process.cpuUsage(before);
      const heap=process.memoryUsage().heapUsed;
      assert.match(page.note,/^Year/);
      assert.ok(f.calls.every(c=>!c.write));
      const keys=f.calls.map(c=>c.key);
      assert.equal(new Set(keys).size,keys.length);
      const sample=samples[phase];
      sample.keys ??= keys;
      assert.deepEqual(keys,sample.keys);
      sample.cpu.push(user+system);
      sample.maxHeap=Math.max(sample.maxHeap,heap);
      if (phase==='cold') tap(f,page,11,11);
    }
    page.onDestroy();
    assert.deepEqual(f.files,files);
  }
  // Hold only the accumulators, outside the UI/CPU samples.
  function retained(files) {
    const live=[];
    global.gc();
    const start=process.memoryUsage().heapUsed;
    for (let i=0;i<20;i++) {
      const last=lastDrinkDays();
      run(files,null,(db,done)=>readStatistics(db,{
        period:'year',now,offset:-300,goals:true,include:last.include
      },done));
      live.push(last);
    }
    global.gc();
    const delta=process.memoryUsage().heapUsed-start;
    assert.deepEqual(live[0].finish(),live[19].finish());
    return Math.round(delta/live.length);
  }
  return {summary,trial,retained};
}

const before=await version(process.argv[2]),after=await version('.');
console.log('records,version,phase,reads,writes,queue_ms,median_cpu_us,p95_cpu_us,max_sample_heap_bytes,retained_per_accumulator_bytes,cpu_us_1_to_20');
for (const size of [0,1825,9125]) {
  const files=longLog(size);
  assert.deepEqual(after.summary(files),before.summary(files));
  const group=()=>({cold:{cpu:[],maxHeap:0},warm:{cpu:[],maxHeap:0}});
  const a=group(),b=group();
  global.gc();
  for (let i=0;i<20;i++) {
    if (i%2) before.trial(files,a);
    after.trial(files,b);
    if (!(i%2)) before.trial(files,a);
  }
  for (const [label,code,samples] of [['before',before,a],['after',after,b]]) {
    const bytes=code.retained(files);
    for (const phase of ['cold','warm']) {
      const {cpu,keys,maxHeap}=samples[phase];
      assert.deepEqual(keys,a.cold.keys);
      const sorted=cpu.slice().sort((x,y)=>x-y);
      console.log([size,label,phase,keys.length,0,keys.length*100,(sorted[9]+sorted[10])/2,
        sorted[18],maxHeap,bytes,cpu.join(' ')].join(','));
    }
  }
}
