import assert from 'node:assert/strict';

export function fakeFile(files = new Map()) {
  const calls = [];
  let tick = 0;
  let timer;
  let native;
  function later(fn, ms) {
    assert.equal(ms,100);
    assert.ok(!timer && !native);
    timer = fn;
    return ++tick;
  }
  function clear() { timer = null; }
  function issue(op) {
    assert.ok(!native && !timer);
    const key = op.uri.slice('internal://app/cl2_'.length,-5);
    assert.equal(op.uri,'internal://app/cl2_'+key+'.json');
    if (!op.removing && op.text === undefined) {
      assert.equal(op.position,0);
      assert.equal(op.length,4096);
    } else if (!op.removing) {
      assert.equal(op.append,false);
      assert.ok(Buffer.byteLength(op.text)<=4096);
    }
    calls.push({key,write:op.text !== undefined});
    native = {op,key};
  }
  function dispatch() {
    const fn = timer;
    timer = null;
    fn();
  }
  function reply(fault) {
    const {op,key} = native;
    native = null;
    if (fault==='full') op.fail('no space',302);
    else if (op.removing) {
      if (files.delete(key)) op.success();
      else op.fail('missing',301);
    } else if (op.text !== undefined) {
      const text = fault==='torn' ? op.text.slice(0,-3) : op.text;
      files.set(key,text);
      op.success();
    } else if (files.has(key)) op.success({text:files.get(key)});
    else op.fail('absent',301);
    return op;
  }
  function drain(fault, index) {
    let count = 0;
    while (timer) {
      assert.ok(count<200000);
      dispatch();
      reply(count++===index ? fault : undefined);
    }
    assert.ok(!native);
  }
  return {file:{readText:issue,writeText:issue,delete:op=>issue({...op,removing:true})},later,clear,files,calls,dispatch,reply,drain};
}
