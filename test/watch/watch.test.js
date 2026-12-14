import {test} from 'node:test';
import assert from 'node:assert/strict';
import {session} from '../../src/watch/session.js';
import {surface} from '../../src/watch/surface.js';
import {profileControls} from '../../src/watch/profile.js';
import {fakeFile} from '../../tools/fake-file.js';

function setup(f) {
  const u=surface({},'en');
  u.now=()=>Date.UTC(2026,1,1);
  u.home=()=>{u.screen='home';};
  profileControls(u);
  session(f.file,f.later,f.clear).attach(u);
  u.reload();
  f.drain();
  return u;
}
test('E04 skippable setup persists, optional mass and locale',()=>{
  for(const skip of [true,false]){
    const f=fakeFile();
    const u=setup(f);
    assert.equal(u.screen,'setup');
    if (!skip) {
      u.press(0);u.press(1);u.press(7);u.press(5);u.press(11);
    }
    u.press(skip?6:7);
    f.drain();
    const reopened=setup(f);
    assert.equal(reopened.screen,'home');
    assert.equal(reopened.profile.massKg,skip?null:75);
    assert.equal(reopened.lang,skip?'en':'ru');
  }
});

import {homeScreen} from '../../src/watch/home.js';
test('E05 empty, quick, repeat, undo and fresh launch',()=>{
  const f=fakeFile(),u=setup(f);
  homeScreen(u);
  u.press(6);f.drain();
  assert.equal(u.page.b1,'No records');
  u.press(5);u.press(5);f.drain();
  assert.equal(u.page.value,'100 mg');
  u.press(1);f.drain();
  assert.equal(u.page.value,'200 mg');
  u.press(7);f.drain();
  assert.equal(setup(f).summary.today,100);
});

import {drinks} from '../../src/watch/drinks.js';
test('E06 choose favorite, one-tap serving, raw recipe absent until coefficient entered',()=>{
  const f=fakeFile(),u=setup(f);
  homeScreen(u);drinks(u);
  u.press(6);f.drain();
  u.press(0);u.press(4);u.press(4);f.drain();
  u.press(0);
  assert.equal(u.page.b0,'Espresso');
  u.press(0);f.drain();
  assert.equal(u.summary.today,80);
  u.press(0);f.drain();
  assert.equal(u.page.b2,'Espresso');
  u.press(6);
  assert.equal(u.page.value,'—');
  const enter=(key,digits)=>{u.press(key);for(const n of digits)u.press(n);u.press(11);};
  enter(2,[1,0]);enter(5,[1]);
  assert.equal(u.page.value,'—');
  enter(4,[8,0]);
  assert.equal(u.page.value,'80 mg');
  u.press(6);f.drain();
  assert.equal(setup(f).root.recipes[0].mg,80);
});

import {clock,instant} from '../../src/watch/time.js';
test('E07 explicit offset distinguishes repeated wall hour, leap day and illegal dates',()=>{
  const c={day:20261101,hour:1,minute:30,offset:-240};
  assert.equal(instant({...c,offset:-300})-instant(c),3600000);
  for(const day of [20240229,20261231,20260101]){
    const v={...c,day};
    assert.deepEqual(clock(instant(v),v.offset),v);
  }
  for(const bad of [{day:20260229},{hour:24},{minute:60},{offset:841}])
    assert.throws(()=>instant({...c,...bad}));
});

import {editor} from '../../src/watch/entry.js';
import {all} from '../../tools/journal-host.js';
test('E08 manual zero, explicit uncertainty, future rejection, one command and failed write',()=>{
  const files=new Map(),f=fakeFile(files),u=setup(f);
  homeScreen(u);drinks(u);editor(u);
  u.now=()=>new Date(2026,1,1,12).getTime();
  u.press(6);f.drain();
  u.press(0);u.press(5);u.press(0);u.press(11);
  u.press(6);u.press(1);
  u.press(1);u.press(1);u.press(2);u.press(3);u.press(11);
  u.press(6);assert.equal(u.page.note,'Future time');
  u.press(5);u.press(0);u.press(0);f.drain();
  const rows=all(files).value;
  assert.equal(rows.length,1);
  assert.equal(rows[0].hi,null);
  assert.equal(rows[0].mg,0);
  u.press(4);f.drain('torn',4);
  assert.equal(u.screen,'error');
  u.press(0);f.drain();
  assert.equal(u.summary.today,0);
});

import {historyScreen} from '../../src/watch/history.js';
test('E09 J01 via buttons, ordered windows, edit, cancel day removal and confirm',()=>{
  const files=new Map(),f=fakeFile(files),u=setup(f);
  homeScreen(u);drinks(u);editor(u);historyScreen(u);
  u.now=()=>new Date(2026,1,1,10).getTime();
  const tap=(...keys)=>{for(const key of keys){u.press(key);f.drain();}};
  tap(6,5,0,5,6,0,11,1,1,9,11,6,0);
  assert.deepEqual(all(files).value.map(x=>new Date(x.at).getHours()),[10,9]);
  tap(1);
  assert.equal(u.summary.today,260);
  tap(7,7);
  assert.equal(u.summary.today,100);
  tap(4,4,4,2);
  assert.equal(u.page.b3,'60 mg');
  tap(12);
  assert.equal(u.page.b3,'100 mg');
  tap(11,2,4,2,8,0,11,0);
  assert.equal(u.summary.today,300);
  tap(2,9,0);
  assert.equal(u.screen,'history');
  tap(9,1);
  assert.equal(all(files).value.length,0);
  assert.equal(u.page.b1,'No records');
});

import {settingsScreen} from '../../src/watch/settings.js';
test('E10 profile, themes and manual language persist independently of journal',()=>{
  const f=fakeFile(),u=setup(f);
  homeScreen(u);settingsScreen(u,profileControls(u));
  function tap(...keys){for(const key of keys){u.press(key);f.drain();}}
  tap(6,5,3,0,0,7,0,11,8);
  assert.equal(u.profile.massKg,70);
  tap(3,2,0,1,3,4);
  assert.equal(u.lang,'ru');
  assert.equal(u.page.value,'1.43 mg/kg');
  tap(3,3,0,2);
  assert.equal(u.prefs.silent,true);
  tap(3,4,0,1);
  assert.equal(u.summary.today,100);
  assert.equal(u.profile.massKg,null);
  assert.equal(u.page.value,'100 mg');
  const again=setup(f);
  assert.equal(again.prefs.theme,1);
  assert.equal(again.lang,'ru');
  tap(3,4,2,1);
  assert.equal(u.screen,'setup');
});

test('E11 favorites stay actionable during a legacy scan and cached counts cost zero reads',()=>{
  const files=new Map(),f=fakeFile(files),u=setup(f);
  homeScreen(u);drinks(u);
  u.press(6);f.drain();
  u.press(0);u.press(4);u.press(4);f.drain();
  u.press(0);u.press(0);f.drain();
  const before=f.calls.length;
  u.press(0);f.drain();
  assert.equal(f.calls.length,before);
  assert.equal(u.page.b2,'Espresso');
  delete u.root.roll.hits;
  u.add();f.dispatch();
  assert.equal(u.page.b0,'Espresso');
  u.press(0);
  f.reply();f.drain();
  assert.equal(u.summary.today,160);
  assert.equal(all(files).value.length,2);
});

test('E11 Recipe preserves fixed manual bounds and never logs a serving',()=>{
  for (const initial of [0,60]) {
    const files=new Map(),f=fakeFile(files),u=setup(f);
    homeScreen(u);drinks(u);editor(u);
    function tap(...keys) {
      for (const key of keys) {u.press(key);f.drain();}
    }
    tap(6);
    if (initial) tap(4);
    tap(0,5,11);
    assert.equal(u.page.note,'Check input');
    tap(8,0,11,5,0,9,4);
    const reopened=setup(f);
    const [item]=reopened.root.recipes;
    assert.equal(reopened.root.recipes.length,1);
    assert.deepEqual([item.mg,item.lo,item.hi],[80,80,80]);
    assert.deepEqual(reopened.root.favorites,[item.id]);
    assert.deepEqual(all(files).value.map(d=>d.mg),initial?[60]:[]);
  }
});
