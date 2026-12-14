import {test} from 'node:test';
import assert from 'node:assert/strict';
import {swipeTarget,crown} from '../src/watch/navigation.js';

test('E02 horizontal loop, detail back, focus lifetime',()=>{
  let s='home';
  for(const name of ['add','history','settings','home']){
    s=swipeTarget(s,'left');
    assert.equal(s,name);
  }
  assert.equal(swipeTarget('detail','right'),'back');
  assert.equal(swipeTarget('home','up'),null);
  const c=crown(), events=[];
  const p={$refs:{knob:{rotation:o=>events.push(o.focus)}}};
  assert.equal(c.focus({}),false);
  c.focus(p);
  assert.equal(c.turn({value:51}),1);
  c.release();
  assert.equal(c.turn({value:49}),0);
  c.focus(p);
  assert.equal(c.turn({value:48}),-1);
  c.release();
  assert.deepEqual(events,[true,false,true,false]);
});
