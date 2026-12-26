import test from 'node:test';
import assert from 'node:assert/strict';
import {all,interruptEvery,run,sample} from '../../tools/journal-host.js';
import {awards,now} from '../../tools/long-log.js';
import {correction} from '../../tools/p7/roll-probe.js';
import {HOUR,unitState} from '../../src/kinetics.js';
import {add} from '../../src/storage/journal.js';
import {checksum,pack,unpack} from '../../src/storage/records.js';
import {defaults,saveProfile} from '../../src/storage/settings.js';
import {home,rebuildSummary,summaryAt} from '../../src/storage/summary.js';

function seed(doses) {
  const files=new Map();
  run(files,1,(db,done)=>{db.root.awards=awards;done();});
  doses.forEach(([at,mg,offset=0,profile],i)=>{
    run(files,i+2,(db,done)=>{
      if (profile) saveProfile(db,at,{...defaults(),...profile});
      add(db,{...sample(i+2),mg,lo:mg,hi:mg},at,offset,now,done);
    });
  });
  return files;
}

function first(files) {
  return {page:0,...all(files).value[0]};
}

function change(old,fields,probe=true) {
  return (db,done)=>{
    db.today=20251231;
    correction(old,fields,probe)(db,()=>home(db,now,-300,(summary,has,systemic)=>{
      done({summary,has,systemic});
    }),now);
  };
}

function verify(files) {
  const root=run(files,null,(db,done)=>done(db.root)).value;
  assert.deepEqual(root.awards,awards);
  assert.deepEqual(root.roll,run(files,null,rebuildSummary).value);
}

const dec=Date.UTC(2025,0,1,3,30);
const base=()=>seed([[dec,80,-300],[now,60]]);
const move=old=>({...old,mg:90,lo:90,hi:90,offset:0});

test('G07 probe and full rebuild agree across fallback boundaries',()=>{
  const spring=Date.UTC(2025,2,9,6,30),fall=Date.UTC(2025,10,2,5,30);
  const fast={absorptionHalfLifeMinutes:1,eliminationHalfLifeHours:2};
  const slow={absorptionHalfLifeMinutes:60,eliminationHalfLifeHours:24};
  const max=Number.MAX_SAFE_INTEGER;
  for (const [doses,patch] of [
    [[[dec,80,-300],[now,60]],{offset:0,mg:90,hi:90}],
    [[[dec,0],[now,60]],null],
    [[[now,0]],null],
    [[[now,80],[dec,0]],null],
    [[[now-HOUR,0],[now,25]],null],
    [[[spring,80,-300,fast],[spring+HOUR,0,-240,slow]],{at:spring+HOUR,offset:-240}],
    [[[fall,80,-240],[fall+HOUR,60,-300]],{at:fall+HOUR,offset:-300}],
    [[[dec,max,840,slow],[now,25,-840,fast]],null],
    [[[dec,80],[now,25]],{drinkId:'tea'}],
    [[[dec,80],[now,25]],{at:now,offset:840}]
  ]) {
    const files=seed(doses),source=new Map(files),old=first(files);
    const fields=patch && {...old,...patch};
    const seq=doses.length+2;
    const expected=run(source,seq,change(old,fields,false));
    assert.deepEqual(run(files,seq,change(old,fields)),expected);
    assert.deepEqual(files,source);
    verify(files);
    if (patch?.at===spring+HOUR) assert.equal(first(files).eliminationHalfLifeHours,24);
  }
});

test('G07 subtracting a large dose can change the 25 mg decision',()=>{
  const files=seed([[now,Number.MAX_SAFE_INTEGER-1],[now,25]]);
  const old=first(files);
  const state=run(files,null,rebuildSummary).value;
  state.groups[0].A-=old.mg;
  const naive=summaryAt(state,now,25);
  const actual=run(files,4,change(old,null)).value;
  verify(files);
  assert.equal(naive.remaining,26);
  assert.ok(naive.minutes>0);
  assert.deepEqual(actual.summary,{today:25,remaining:25,minutes:0});
});

test('G07 zero direct unit can still leave a positive transported residue',()=>{
  const span=5380*HOUR;
  const files=seed([[now-span,80],[now-span/2,0],[now,0]]);
  const old=first(files);
  assert.equal(unitState(old,span).R,0);
  const source=new Map(files);
  const actual=run(files,5,change(old,null)).value;
  const expected=run(source,5,change(old,null,false)).value;
  assert.equal(expected.summary.remaining,0);
  assert.ok(actual.summary.remaining>0);
  const oracle=run(files,null,rebuildSummary).value;
  assert.deepEqual(summaryAt(oracle,now,0),expected.summary);
});

test('G07 every interrupted move and removal reopens one whole generation and repairs mirrors',()=>{
  const files=base(),old=first(files);
  for (const action of [change(old,move(old)),change({...move(old),page:2},null)]) {
    const before=all(files);
    const after=new Map(files);
    run(after,before.seq+1,action);
    const committed=all(after);
    verify(after);
    interruptEvery(files,committed.seq,action,(copy,saved)=>{
      const opened=all(copy);
      assert.ok(opened.seq===before.seq || opened.seq===committed.seq);
      if (saved) assert.equal(opened.seq,committed.seq);
      assert.deepEqual(opened.value,opened.seq===before.seq?before.value:committed.value);
      verify(copy);
      run(copy,opened.seq+1,(db,done)=>done());
      assert.equal(copy.get('a'),copy.get('b'));
      assert.deepEqual(all(copy).value,opened.value);
      verify(copy);
    });
    run(files,committed.seq,action);
  }
});

test('G07 bad mirrors, page checksum and rechecksummed wrong generation',()=>{
  const files=base(),old=first(files),action=change(old,move(old));
  for (const key of ['a','b']) {
    const copy=new Map(files);
    copy.set(key,copy.get(key).replace('regularity','regularitY'));
    assert.ok(run(copy,4,action).recovered);
    assert.equal(copy.get('a'),copy.get('b'));
    verify(copy);
  }
  const lost=new Map(files);
  lost.delete('a');
  lost.delete('b');
  assert.throws(()=>run(lost,4,action),/Missing roots/);
  const page=unpack(files.get('d0a'),'d0');
  const wrong=pack('d0',page.seq+1,page.value);
  files.set('d0a',wrong);
  assert.throws(()=>run(files,4,action),/Damaged d0/);
  const root=unpack(files.get('a'),'root');
  const key=root.value.blocks[0][0]>0?'i0a':'i0b';
  const index=unpack(files.get(key),'i0');
  index.value[0][2]=checksum(wrong);
  files.set(key,pack('i0',index.seq,index.value));
  root.value.blocks[0][1]=checksum(files.get(key));
  for (const k of ['a','b']) files.set(k,pack('root',root.seq,root.value));
  assert.throws(()=>run(files,4,action),/Wrong generation/);
});
