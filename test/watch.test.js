import {test} from 'node:test';
import assert from 'node:assert/strict';
import {session} from '../src/watch/session.js';
import {surface} from '../src/watch/surface.js';
import {profileControls} from '../src/watch/profile.js';
import {fakeFile} from '../tools/fake-file.js';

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
      u.press(0);u.press(0);u.press(1);u.press(7);u.press(5);u.press(11);
    }
    u.press(skip?6:7);
    f.drain();
    const reopened=setup(f);
    assert.equal(reopened.screen,'home');
    assert.equal(reopened.profile.massKg,skip?null:75);
    assert.equal(reopened.lang,skip?'en':'ru');
  }
});

import {homeScreen} from '../src/watch/home.js';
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

import {drinks} from '../src/watch/drinks.js';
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
