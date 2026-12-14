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
