import {manual} from '../../src/watch/home.js';
import {localStamp,mg} from '../../src/watch/planning/graph.js';
import {list,serving} from '../../src/catalog/library.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {surface} from '../../src/watch/surface.js';
import {planning} from '../../src/watch/planning/planning.js';
import {defaults} from '../../src/storage/settings.js';

function setup(profile,rows=[]) {
  const u=surface({},'en');
  let now=new Date(2026,11,14,12).getTime();
  const records=[];
  u.now=()=>now;
  u.root={recipes:[]};
  u.drinkBook={list,serving,manual};
  Object.assign(u,{localStamp,mg});
  u.profile=profile;
  u.register=d=>records.push(d);
  planning(u);
  u.plan({rows},()=>{});
  u.press(12);
  return {page:u.page,tap:(...keys)=>keys.forEach(u.press),records,advance:ms=>{now+=ms;}};
}
const p={...defaults(),dayGoal:{unit:'mg',value:200},sleepGoal:{unit:'mg',value:25},sleep:Array(7).fill(0)};

test('F06 one drink, last clock minute, day remaining and midnight rollover',()=>{
  const {tap,page,records,advance}=setup(p);
  tap(0,1,0,0,11);
  assert.equal(page.b9,'12/14 13:45');
  assert.equal(page.b7,'12/15 00:00');
  assert.equal(page.b5,'Daily 100 mg');
  assert.equal(page.value,'R 0 → 20 mg');
  tap(2,7,8,0,11);
  assert.equal(page.b7,'12/16 00:00');
  assert.equal(page.b12,'');
  tap(12);
  advance(781*60000);
  tap(4);
  assert.equal(page.value,'Time passed');
  tap(3,12,0,10);
  assert.equal(page.title,'Budget · Base');
  assert.deepEqual(records,[]);
});

test('F06 unavailable forecasts, invalid delay and explicit registration only',()=>{
  const {tap,page,records}=setup(defaults());
  tap(0,8,0,11);
  assert.equal(page.value,'— Sleep?');
  assert.equal(page.b9,'Off');
  tap(2,2,8,8,1,11);
  assert.equal(page.note,'Check input');
  tap(10,12);
  assert.equal(page.title,'Taken? 80 mg');
  assert.equal(records.length,0);
  tap(1);
  assert.deepEqual(records.map(d=>d.mg),[80]);
});

test('F06 catalog is read-only, unknown upper leaves central model accessible',()=>{
  const {tap,page,records}=setup(p);
  tap(1);
  assert.equal(page.title,'Espresso');
  assert.equal(page.b4,'');
  tap(2,4);
  assert.equal(page.value,'No upper');
  assert.equal(page.b9,'No upper');
  assert.equal(page.b5,'Daily No upper');
  tap(4);
  assert.equal(page.value,'R 0 → 16 mg');
  tap(0,5,0,0,11);
  assert.equal(page.b9,'No time');
  assert.equal(page.b5,'Daily 0 mg !');
  assert.deepEqual(records,[]);
});
