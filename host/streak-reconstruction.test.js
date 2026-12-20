import test from 'node:test';
import assert from 'node:assert/strict';
import { goalLimit } from '../src/budget.js';
import { remainingRange } from '../src/range.js';
import { add, clearData, edit } from '../src/storage/journal.js';
import { defaults, profileAt, saveProfile } from '../src/storage/settings.js';
import { daily } from '../src/storage/summary.js';
import { instant } from '../src/watch/time.js';
import { all, run, sample } from '../tools/journal-host.js';
import { streaksOnOpen } from './streaks.js';

const lastDay = 20251116;
const now = Date.UTC(2025,10,17,12);
const offset = 0;
const key = {value:50,unit:'mg'};
const lengths = days=>({daily:days,evening:days,regularity:days});

function commit(files, change) {
  const {seq} = run(files,null,(db,done)=>done());
  return run(files,seq+1,change).value;
}

function read(files) {
  const root = run(files,null,(db,done)=>done(db.root)).value;
  return {root,rows:all(files).value};
}

// This fixture supplies known historical local boundaries and one known
// sleep schedule. It does not resolve a real profile's timezone history.
function fact({root,rows}, day, {mg,count}) {
  const sleepAt = instant({day,hour:23,minute:0,offset});
  const end = instant({day,hour:23,minute:59,offset})+59999;
  const dailyProfile = profileAt(root,end);
  const sleepProfile = profileAt(root,sleepAt);
  return {
    day,entries:count,
    daily:{mg,limitMg:goalLimit(dailyProfile.dayGoal,dailyProfile.massKg,false).mg},
    evening:{mg:remainingRange(rows,sleepAt).mg,limitMg:goalLimit(sleepProfile.sleepGoal,sleepProfile.massKg,true).mg}
  };
}

function full(snapshot) {
  const totals = new Map();
  for (const row of snapshot.rows) {
    if (!totals.has(row.day)) totals.set(row.day,{mg:0,count:0});
    const day = totals.get(row.day);
    day.mg += row.mg;
    day.count++;
  }
  return new Map(Array.from(totals,([day,total])=>[day,fact(snapshot,day,total)]));
}

function evaluate(snapshot, facts=full(snapshot)) {
  return streaksOnOpen(facts.values(),{now,offset,awarded:snapshot.root.awards});
}

function seedAwarded() {
  const files = new Map();
  commit(files,(db,done)=>{
    saveProfile(db,Date.UTC(2025,10,10),{...defaults(),dayGoal:key,sleepGoal:key,sleep:Array(7).fill(1380)});
    done();
  });
  for (let day=10;day<=16;day++) {
    const at = Date.UTC(2025,10,day,12);
    commit(files,(db,done)=>add(db,{...sample(db.seq,at),name:'Decaf',mg:0,lo:0,hi:0},at,offset,now,done));
  }
  const {active,newAwards} = evaluate(read(files));
  assert.deepEqual(active,lengths(7));
  assert.deepEqual(newAwards,['daily','evening','regularity'].map(type=>({type,level:7,day:lastDay})));
  // A test-only caller commits candidates to the existing slot through the
  // same queue and envelope. Device launch is not wired to G05 yet.
  commit(files,(db,done)=>{db.root.awards.push(...newAwards);done();});
  return {files,awards:newAwards};
}

test('G06 moved intake: affected days match full reconstruction without revoking or repeating awards',()=>{
  const {files,awards} = seedAwarded();
  const original = read(files);
  const cache = full(original);
  const intake = original.rows.find(row=>row.day===lastDay);
  assert.deepEqual(evaluate(original),{active:lengths(7),newAwards:[]});

  for (const at of [Date.UTC(2025,10,15,12),intake.at]) {
    commit(files,(db,done)=>edit(db,0,intake.id,{...intake,at},now,done));
    const reopened = read(files);
    for (const day of [20251115,lastDay]) {
      const total = run(files,null,(db,done)=>daily(db,day,done)).value;
      if (total.count) cache.set(day,fact(reopened,day,total));
      else cache.delete(day);
    }
    assert.deepEqual(cache,full(reopened));
    const expected = {active:lengths(at===intake.at ? 7 : 0),newAwards:[]};
    assert.deepEqual(evaluate(reopened,cache),expected);
    assert.deepEqual(evaluate(read(files)),expected);
    assert.deepEqual(reopened.root.awards,awards);
  }
});

test('G06 reopen after history clear keeps awards, full reset clears them and their source rows',()=>{
  const {files,awards} = seedAwarded();
  const empty = {active:lengths(0),newAwards:[]};
  commit(files,(db,done)=>clearData(db,'history',true,now,offset,done));
  const cleared = read(files);
  assert.deepEqual(cleared.rows,[]);
  assert.deepEqual(cleared.root.awards,awards);
  assert.equal(cleared.root.profiles.length,1);
  assert.deepEqual(evaluate(cleared),empty);

  // Reset a separate populated fixture to cover journal and awards together.
  const seeded = seedAwarded();
  commit(seeded.files,(db,done)=>clearData(db,'all',true,now,offset,done));
  for (let i=0;i<2;i++) {
    const reset = read(seeded.files);
    assert.deepEqual(reset.rows,[]);
    assert.deepEqual(reset.root.awards,[]);
    assert.deepEqual(reset.root.profiles,[]);
    assert.deepEqual(evaluate(reset),empty);
  }
});
