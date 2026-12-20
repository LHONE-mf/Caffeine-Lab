import test from 'node:test';
import assert from 'node:assert/strict';
import { localDay } from '../src/storage/records.js';
import { streaksOnOpen } from './streaks.js';

const zero = Object.freeze({mg:0,limitMg:50});
const from = Date.parse('2025-11-25T00:00Z');
const dayMs = 86400000;
function facts(count) {
  return Array.from({length:count},(_,i)=>Object.freeze({
    day:localDay(from+i*dayMs,0),
    entries:1,daily:zero,evening:zero
  }));
}
function evaluate(rows, at, awarded=[], offset=0) {
  return streaksOnOpen(Object.freeze(rows.slice()),{now:Date.parse(at),offset,awarded:Object.freeze(awarded)});
}
const all = days=>({daily:days,evening:days,regularity:days});

test('G05 a seven-day run crosses the threshold only at next local midnight',()=>{
  const rows = facts(7); // Nov 25 through Dec 1
  const before = evaluate(rows,'2025-12-02T04:59:59Z',[],-300);
  assert.deepEqual(before,{active:all(6),newAwards:[]});
  const result = evaluate(rows,'2025-12-02T05:00:00Z',[],-300);
  assert.deepEqual(result,{
    active:all(7),
    newAwards:['daily','evening','regularity'].map(type=>({type,level:7,day:20251201}))
  });
  assert.deepEqual(evaluate(rows,'2025-12-02T05:00:00Z',result.newAwards,-300),{
    active:all(7),newAwards:[]
  });
});

test('G05 six days and a gap break each run, including an explicit empty day',()=>{
  const rows = facts(8);
  const sparse = rows.filter((_,index)=>index!==6);
  const empty = rows.map((fact,index)=>index===6 ? {...fact,entries:0} : fact);
  for (const history of [sparse,empty]) {
    assert.deepEqual(evaluate(history,'2025-12-03T00:00Z'),{active:all(1),newAwards:[]});
    assert.deepEqual(evaluate(history.slice(0,6),'2025-12-02T00:00Z'),{active:all(0),newAwards:[]});
  }
});

test('G05 each goal uses its own available resolved comparison, equality qualifies',()=>{
  const rows = facts(7).map((fact,i)=>({
    ...fact,
    daily:i===6 ? {mg:51,limitMg:50} : {mg:50,limitMg:50},
    evening:i===5 ? {mg:0,limitMg:null} : zero
  }));
  assert.deepEqual(evaluate(rows,'2025-12-02T00:00Z'),{
    active:{daily:0,evening:1,regularity:7},
    newAwards:[{type:'regularity',level:7,day:20251201}]
  });
  rows[6] = {...rows[6],daily:{mg:50,limitMg:50}};
  rows[5] = {...rows[5],evening:null};
  assert.deepEqual(evaluate(rows,'2025-12-02T00:00Z').newAwards.map(a=>a.type),['daily','regularity']);
});

test('G05 all four levels unlock independently by type, once across separate runs',()=>{
  const rows = facts(374).filter((_,i)=>i!==365); // break followed by eight days
  const opening = new Date(from+374*dayMs).toISOString();
  const daily7 = Object.freeze({type:'daily',level:7,day:20240101});
  const result = evaluate(rows.reverse(),opening,[daily7]);
  assert.deepEqual(result.active,all(8));
  for (const type of Object.keys(result.active)) {
    assert.deepEqual(result.newAwards.filter(a=>a.type===type).map(a=>a.level),
      type==='daily' ? [30,90,365] : [7,30,90,365]);
  }
  assert.deepEqual(evaluate(rows,opening,[daily7,...result.newAwards]).newAwards,[]);
});

test('G05 empty history and conflicting completed daily facts',()=>{
  assert.deepEqual(evaluate([],'2025-12-02T00:00Z'),{active:all(0),newAwards:[]});
  const fact = facts(1)[0];
  assert.throws(()=>evaluate([fact,fact],'2025-12-02T00:00Z'),/Duplicate daily fact/);
});
