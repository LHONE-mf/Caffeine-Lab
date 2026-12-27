// Node 24 only. Instrument the actual three reductions in memory. Keep the
// unmodified imports as the oracle. No changes to the watch or journal files.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {point,series,comparison} from '../../src/forecast/series.js';
import {projection} from '../../src/forecast/plan.js';
import {simulate} from '../../src/forecast/simulation.js';
import {defaults} from '../../src/storage/settings.js';
import {HOUR} from '../../src/kinetics.js';
import {pack,unpack,bytes} from '../../src/storage/records.js';
import {fakeFile} from '../fake-file.js';

process.env.TZ='America/New_York';
const kernels={
  'series.js':['point','rows,at,before',['R','M','lo','hi']],
  'peak.js':['sample','doses,at,before',['M','slope']],
  'range.js':['remainingRange','doses,at',['lo','mg','hi']]
};

// Isolate the experiment's module graph so the oracle never takes the shortcut.
registerHooks({
  resolve(specifier,context,next) {
    const r=next(specifier,context);
    if (context.parentURL?.endsWith('?probe') && r.url.startsWith('file:')) r.url+='?probe';
    return r;
  },
  load(url,context,next) {
    const result=next(url,context);
    if (!url.endsWith('?probe')) return result;
    const file=url.split('/').pop().split('?')[0];
    let code=String(result.source);
    if (file==='pages.js') code=code.replace('last, latest]',`last, latest,
      +(rows.length<=128 && rows.every(d=>d.lo!==null && d.hi!==null && d.hi<=128 && d.eliminationHalfLifeHours<=5))]`);
    if (file==='graph.js') code=code.replace(/export function readForecast[\s\S]*?\n}/,'export function readForecast(...args){return globalThis.snapshot(...args);}');
    if (kernels[file]) {
      const [name,args,fields]=kernels[file];
      const signature=new RegExp('function '+name+'\\([^)]*\\) {');
      code=code.replace(signature,`function ${name}(${args}) {
        return globalThis.certify(fold,${args.split(',')[0]},at,${args.includes('before')?'before':'false'},${JSON.stringify(fields)});
      }
      function fold(${args.includes('before')?args:args+',before'},seed) {`);
      for (const field of fields) code=code.replace(new RegExp('\\b'+field+' *= *0'),field+'=seed.'+field);
      assert.ok(code.includes('globalThis.certify'),url+code.slice(0,100));
    }
    return {...result,source:code};
  }
});
const {all,start,run,sample,interruptEvery}=await import('../journal-host.js?probe');
let {longLog,now}=await import('../long-log.js?probe');
const {add,edit,removeRecord}=await import('../../src/storage/journal.js?probe');
const {screen,tap}=await import('../watch-host.js?probe');
const probe={
  ...await import('../../src/forecast/series.js?probe'),
  ...await import('../../src/forecast/plan.js?probe'),
  ...await import('../../src/forecast/simulation.js?probe')
};

let files,reads,fallbacks;
function read(action) {
  const s=start(files,null,action);
  s.f.drain();
  assert.ifError(s.error);
  reads+=s.f.calls.length;
  assert.ok(s.f.calls.every(c=>!c.write));
  return s.result;
}

globalThis.snapshot=(db,done,time)=>{
  const rows=[];
  let i=0;
  function next() {
    if (i===db.root.count) return done({rows,now:time});
    db.info(i,entry=>{
      if (!rows.length && entry[5] && entry[4]<=time-434*HOUR) {
        rows.prefix=++i;
        const age=Math.floor((time-24*HOUR-entry[4])/(5*HOUR));
        rows.weight=(rows.weight || 0)+2**-Math.min(age,100);
        rows.seq=db.seq;
        next();
        return;
      }
      db.read(i++,page=>{
        if (page.length+rows.length>128) return done(null);
        for (const d of page) {
          if (d.at>time) throw Error('future');
          rows.push(d);
        }
        next();
      });
    });
  }
  next();
};

// Each skipped page has <=128 rows. At the earliest sample (now-24h)
// each unit has decayed >=82 half-lives. Include slack for M, slope and sums.
globalThis.certify=(fold,rows,at,before,fields)=>{
  const low={},high={};
  for (const k of fields) low[k]=0;
  if (!rows.prefix) return fold(rows,at,before,low);
  assert.ok(at>=now-24*HOUR);
  const bound=rows.weight*128*128*8*2**(-Math.floor((at-now+24*HOUR)/(5*HOUR)));
  for (const k of fields) high[k]=bound;
  if ('slope' in low) {low.slope=-64*bound;high.slope=64*bound;}
  const a=fold(rows,at,before,low);
  const b=fold(rows,at,before,high);
  if (fields.every(k=>a[k]===b[k])) return a;
  fallbacks++;
  // Reopen against the same generation. Skipped pages have no jumps or
  // missing bounds in this window. Continue each accumulator in order.
  low.slope=0;
  let seed=low;
  read((db,done)=>{
    assert.equal(db.seq,rows.seq);
    let i=0;
    function next() {
      if (i===rows.prefix) return done();
      db.read(i++,page=>{seed=fold(page,at,before,seed);next();});
    }
    next();
  });
  return fold(rows,at,before,seed);
};

const direct={series,comparison,projection,simulate};
function outputs(api,rows,target=25) {
  const profile={...defaults(),sleep:Array(7).fill(1320),sleepGoal:{unit:'mg',value:target},dayGoal:{unit:'mg',value:200}};
  const drink={at:now+HOUR,mg:50,lo:40,hi:60};
  return [12,24,48].map(h=>api.series(rows,now,h,null,240)).concat([true,false].map(mode=>{
    const sim=api.simulate(rows,now,profile,drink,mode);
    return [api.projection(rows,now,profile,null,mode),sim,api.comparison(rows,now,sim.dose,sim.sleepAt)];
  }));
}
function snapshot() {return read((db,done)=>globalThis.snapshot(db,done,now)).value;}
function check(label,target) {
  const before=new Map(files);
  reads=fallbacks=0;
  const data=snapshot();
  const open=reads;
  if (data) assert.deepEqual(outputs(probe,data.rows,target),outputs(direct,all(files).value,target));
  assert.deepEqual(files,before);
  console.log(label,data?.rows.length??'dense',open,fallbacks,reads);
  return data;
}

function ui() {
  const f=fakeFile(new Map(files));
  const {later,clear}=f;
  let frame,lines=0;
  f.later=(fn,ms)=>{
    if (ms===100) return later(fn,ms);
    assert.equal(ms,250);
    frame=fn;
    return -1;
  };
  f.clear=id=>{if(id===-1) frame=null;else clear(id);};
  const p=screen(f,{now,language:'ru'});
  tap(f,p,12);
  const ctx={fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){lines++;}};
  p.$refs={plot:{getContext:()=>ctx}};
  reads=fallbacks=0;
  const start=f.calls.length;
  const t=process.cpuUsage();
  tap(f,p,9);
  frame();
  const {user,system}=process.cpuUsage(t);
  assert.equal(p.route,'graph');
  assert.equal(lines,2);
  const graph=[reads+f.calls.length-start,fallbacks];
  p.plotTap({globalX:289});
  p.plotTap({globalX:150});
  const result=[p.title,p.value,p.note];
  tap(f,p,10,10);
  assert.equal(p.route,'plan');
  result.push(p.title,p.value,p.note);
  p.onDestroy();
  assert.deepEqual(f.files,files);
  return {result,graph,cpu:user+system};
}
function compareUI() {
  const candidate=ui();
  const cpu=[candidate.cpu];
  for (let i=1;i<20;i++) {
    const trial=ui();
    assert.deepEqual(trial.graph,candidate.graph);
    assert.deepEqual(trial.result,candidate.result);
    cpu.push(trial.cpu);
  }
  cpu.sort((a,b)=>a-b);
  console.log('graph us',cpu.join(','),'median',(cpu[9]+cpu[10])/2,'p95',cpu[18]);
  const saved=globalThis.snapshot;
  const rows=all(files).value;
  globalThis.snapshot=(db,done)=>done({rows,now});
  assert.deepEqual(candidate.result,ui().result);
  globalThis.snapshot=saved;
  console.log('graph reads/fallbacks',...candidate.graph);
}

for (const n of [0,128,129,1825,9125]) {
  files=longLog(n);
  assert.ok(check(n));
  assert.equal(fallbacks,0);
  compareUI();
  let delta=0,max=0;
  for (const [key,text] of files) {
    if (!/^i[0-9]+[ab]$/.test(key)) continue;
    const id=key.slice(0,-1);
    const {seq,value}=unpack(text,id);
    delta+=bytes(text)-bytes(pack(id,seq,value.map(entry=>entry.slice(0,5))));
    max=Math.max(max,bytes(text));
  }
  console.log('index delta/max',delta,max);
}

// A gap leaves no recent term to absorb even a tiny prefix.
now+=500*HOUR;
reads=fallbacks=0;
const gap=snapshot();
assert.equal(gap.rows.length,0);
assert.deepEqual(probe.series(gap.rows,now,24,null,120),series(all(files).value,now,24,null,120));
assert.equal(fallbacks,35);
console.log('gap 9125',fallbacks,reads);

files=new Map();
const old=now-500*HOUR;
for (let i=1;i<=129;i++) run(files,i,(db,done)=>add(db,{...sample(i),hi:90},old,0,now,done));
function change(seq,action) {
  const s=start(files,seq,action);
  s.f.drain();
  assert.ifError(s.error);
  const writes=s.f.calls.filter(c=>c.write).length;
  console.log('update',seq,s.f.calls.length-writes,writes);
}
change(130,(db,done)=>add(db,sample(130),now,0,now,done));
const target=point(all(files).value,now+17*60000).R;
for (const [goal,minute] of [[target,17],[target-1e-12,18]]) {
  const data=check('threshold',goal);
  const [upper,central]=outputs(probe,data.rows,goal).slice(-2);
  assert.equal(upper[0].time.reason,'unknown-upper');
  assert.equal(central[0].time.minutes,minute);
}
const first=all(files).value[0];
const revise=(db,done)=>edit(db,0,first.id,{...first,hi:null},now,done);
const original=files;
let cuts=0;
interruptEvery(original,131,revise,copy=>{
  files=copy;
  const rows=all(files).value;
  const data=snapshot();
  assert.equal(data===null,rows[0].hi===null);
  if (data) assert.deepEqual(probe.point(data.rows,now),point(rows,now));
  cuts++;
});
console.log('cuts',cuts);
files=original;
change(131,revise);
assert.equal(check('edit'),null);
change(132,(db,done)=>removeRecord(db,0,first.id,done));
assert.ok(check('delete'));
const valid=files;
for (const key of ['i0','d0']) {
  files=new Map(valid);
  for (const suffix of ['a','b']) files.set(key+suffix,'broken');
  if (key==='i0') assert.ok(check('index'));
  else {
    const data=snapshot();
    assert.throws(()=>probe.point(data.rows,now-1),/Damaged d0/);
    console.log('corrupt prefix rejected on fallback');
  }
}
