import assert from 'node:assert/strict';
import { fakeFile } from './fake-file.js';
import { fileQueue } from '../src/storage/file-queue.js';
import { transaction } from '../src/storage/store.js';
import { localDay } from '../src/storage/records.js';

export function sample(id, at=Date.UTC(2026,0,1)+id) {
  return {id,at,offset:0,day:localDay(at,0),mg:80,lo:60,hi:null,
    absorptionHalfLifeMinutes:10,eliminationHalfLifeHours:5,portion:1,
    name:'咖啡 Кофе',source:'manual',drinkId:'manual'};
}

export function start(files,seq,action) {
  const f=fakeFile(files);
  const queue=fileQueue(f.file,f.later,f.clear);
  const state={f,queue};
  assert.ok(transaction(queue,seq,action,(error,result)=>{state.error=error;state.result=result;}));
  return state;
}
export function run(files,seq,action) {
  const state=start(files,seq,action);
  state.f.drain();
  if (state.error) throw state.error;
  assert.ok(state.result);
  return state.result;
}
export function all(files) {
  return run(files,null,(db,done)=>{
    const rows=[];
    function read(i) {
      if(i===db.root.count) done(rows);
      else db.read(i,part=>{rows.push(...part);read(i+1);});
    }
    read(0);
  });
}
export function append(db,done) { db.append(sample(db.seq),done); }

export function interruptEvery(base,seq,action,inspect) {
  const full=start(new Map(base),seq,action);
  full.f.drain();
  if (full.error) throw full.error;
  for (let i=0;i<full.f.calls.length;i++) {
    for (const fault of ['full','torn']) {
      const files=new Map(base), s=start(files,seq,action);
      for(let j=0;j<=i;j++) {
        s.f.dispatch();
        s.f.reply(j===i?fault:undefined);
      }
      inspect(files,Boolean(s.result));
    }
  }
}
