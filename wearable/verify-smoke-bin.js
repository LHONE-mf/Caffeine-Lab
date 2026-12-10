const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function readBin(filename) {
  const bin = fs.readFileSync(filename);
  assert.equal(bin[0], 0xbe, 'Expected unsigned Lite Wearable BIN');
  let offset = 1;
  function take(size) {
    assert(Number.isSafeInteger(size) && size >= 0 && size <= bin.length - offset, 'Invalid BIN record length');
    const bytes = bin.subarray(offset, offset + size);
    offset += size;
    return bytes;
  }
  function readString() {
    return take(take(4).readUInt32BE()).toString('utf8');
  }
  const bundle = readString();
  const files = new Map();
  while (offset < bin.length) {
    const name = readString();
    const directory = readString();
    const path = directory ? directory + '/' + name : name;
    assert(!files.has(path), 'Duplicate BIN entry: ' + path);
    files.set(path, take(Number(take(8).readBigUInt64BE())));
  }
  return { bundle, files };
}

function normalizedConfig(config) {
  delete config.app.appEnvironments;
  delete config.app.apiVersion.compileSdkVersion;
  delete config.app.apiVersion.compileSdkType;
  const defaults = config.deviceConfig.default;
  if (defaults) {
    delete defaults.debug;
    if (Object.keys(defaults).length === 0) delete config.deviceConfig.default;
  }
  config.module.package = config.app.bundleName;
  return config;
}

if (process.argv[2] === '--normalize-config') {
  const filename = process.argv[3];
  const config = normalizedConfig(JSON.parse(fs.readFileSync(filename, 'utf8')));
  fs.writeFileSync(filename, JSON.stringify(config));
  process.exit(0);
}

// Deterministic native/timer mocks. Never execute a timer inside a native callback.
let now = 1000;
let pending;
let timer;
let nextId = 0;
let calls = 0;
let inside = false;
let synchronous = false;
const uri = 'internal://app/p0_utf8.json';
const mockFiles = [
  {uri, length:4103, type:'file'},
  {uri:'p0_utf8_moved.json',length:4103,type:'file'}
];
function respond(method,op) {
  if(method==='list') op.success({fileList:mockFiles});
  else op.success({text:op.position===0?'{"s":"':'я茶Z"}'});
}
function enqueue(method,op) {
  assert(!inside && !pending,'Nested or parallel native call');
  calls++;
  if(synchronous) {
    inside=true;
    now+=7;
    respond(method,op);
    inside=false;
  } else pending={method,op};
}
function ViewModel(options) { Object.assign(this,options); }
const context=vm.createContext({
  ViewModel,
  _c:(tag,props,children)=>({tag,props,children}),
  requireNative:name=>{
    assert.equal(name,'system.file');
    return {list:op=>enqueue('list',op),readText:op=>enqueue('read',op)};
  },
  Date:{now:()=>now},
  setTimeout:(fn,delay)=>{
    assert(!timer);
    assert.equal(delay,100);
    timer={fn,id:++nextId};
    return timer.id;
  },
  clearTimeout:id=>{if(timer && timer.id===id) timer=undefined;}
});
function checkProbe(page) {
  function reset() {
    Object.assign(page,page.data);
    const before=calls;
    if(page.onInit) page.onInit();
    if(page.onShow) page.onShow();
    assert.equal(calls,before);
    assert.equal(page.status,'Ready - read only');
  }
  function ignored() {
    const before=calls;
    page.list();page.timer();page.auto();
    assert.equal(calls,before);
  }
  function callback(method,fn) {
    assert.equal(pending.method,method);
    const op=pending.op;
    pending=undefined;
    const before=calls;
    inside=true;
    now+=7;
    fn(op);
    inside=false;
    assert.equal(calls,before);
    return op;
  }
  function fire() {
    assert(!inside && timer);
    const fn=timer.fn;
    timer=undefined;
    now+=100;
    fn();
  }
  function list() {
    page.list();ignored();
    callback('list',op=>{assert.equal(op.uri,'internal://app/');respond('list',op);});
    assert.equal(page.status,'List OK');
  }
  function testTimer() {
    page.timer();ignored();fire();
    assert.equal(page.status,'Timer OK');
    assert.equal(page.timeText,'100 ms');
  }
  function first() {
    page.auto();ignored();
    return callback('read',op=>{
      assert.equal(op.uri,uri);
      assert.equal(op.position,0);
      assert.equal(op.length,6);
      respond('read',op);
    });
  }
  reset();
  page.auto();page.timer();
  assert.equal(calls,0);
  page.list();
  callback('list',op=>op.success({fileList:[mockFiles[0]]}));
  assert.equal(page.status,'List MISMATCH');
  assert.equal(page.detail,'Count 1');
  page.next();
  assert.equal(page.title,'File 1/1');
  assert.equal(page.status,uri.slice(0,23));
  assert.equal(page.detail,uri.slice(23,58));
  assert.equal(page.timeText,'4103 B / file');
  const listBefore=calls;
  testTimer();
  assert.equal(calls,listBefore,'Independent timer must not call native API');
  reset();
  page.list();
  callback('list',op=>op.success({fileList:Array(9).fill(mockFiles[0])}));
  assert.equal(page.status,'List too large');
  ignored();
  reset();
  page.list();
  callback('list',op=>op.fail('IO',300));
  assert.equal(page.status,'List FAIL 300');
  ignored();
  reset();list();
  page.next();
  assert.equal(page.title,'File 1/2');
  page.next();
  assert.equal(page.title,'File 2/2');
  assert.equal(page.status,'p0_utf8_moved.json');
  assert.equal(page.timeText,'4103 B / file');
  testTimer();
  page.auto();
  callback('read',op=>op.fail('IO',300));
  assert.equal(page.status,'Read 1 FAIL 300');
  assert.equal(timer,undefined);
  ignored();
  reset();list();testTimer();first();
  const stale=timer.fn;
  page.onHide();
  assert.equal(timer,undefined);
  const before=calls;
  stale();
  assert.equal(calls,before);
  assert.equal(page.status,'Cancelled');
  ignored();
  reset();list();testTimer();
  const previous=first();
  assert.equal(page.status,'Read 1 OK');
  previous.success({text:'bad'});
  assert.equal(page.status,'Read 1 OK');
  assert.equal(pending,undefined);
  fire();
  callback('read',op=>{
    assert.equal(op.uri,uri);
    assert.equal(op.position,4095);
    assert.equal(op.length,8);
    respond('read',op);
  });
  assert.equal(page.status,'Auto 2 OK');
  assert.equal(page.timeText,'114 ms');
  ignored();
  reset();
  synchronous=true;
  page.list();testTimer();page.auto();
  assert.equal(page.status,'Read 1 OK');
  fire();
  assert.equal(page.status,'Auto 2 OK');
  assert.equal(page.detail,'2/2 exact');
  synchronous=false;
  ignored();
  console.log('PASS: list metadata, one-shot timer, two bounded read-only calls, no native reentry, stop and lifecycle cancellation (mock API).');
}

if (process.argv[2] === '--source') {
  const root=__dirname+'/entry/src/main/js/MainAbility/pages/index/index';
  const source=fs.readFileSync(root+'.js','utf8');
  assert(source.includes("import file from '@system.file';"));
  const transformed=source.replace("import file from '@system.file';","var file = requireNative('system.file');")
    .replace('export default {','({').replace(/};\s*$/,'})');
  const page=vm.runInContext(transformed,context,{filename:root+'.js',timeout:1000});
  const hml=fs.readFileSync(root+'.hml','utf8');
  for(const [method,label] of [['list','List'],['timer','Timer'],['next','Next file'],['auto','Auto 2']]) {
    assert(hml.includes('onclick="'+method+'">'+label+'</text>'));
  }
  checkProbe(page);
  process.exit(0);
}

const { bundle, files } = readBin(process.argv[2]);
const config = JSON.parse(files.get('config.json').toString('utf8'));
assert.equal(config.app.bundleName, bundle);
assert.equal(config.app.version.code, 5);
assert.equal(config.app.version.name, '0.1.4');
const moduleConfig = config.module;
const ability = moduleConfig.abilities.find(item => item.name === moduleConfig.mainAbility);
assert(ability, 'Missing main ability');
const route = moduleConfig.js.find(item => item.name === ability.name);
assert(route && route.pages.length, 'Missing initial page');
const root = '/assets/js/' + ability.srcPath + '/';
function evaluate(path) {
  assert(files.has(path), 'Missing BIN entry: ' + path);
  const model = vm.runInContext(files.get(path).toString('utf8'), context, {filename: path, timeout: 1000});
  assert(model instanceof ViewModel, path + ' did not return a ViewModel');
  return model;
}
const app = evaluate(root + 'app.js');
assert.equal(typeof app.onCreate, 'function');
assert.equal(typeof app.onDestroy, 'function');
const page = evaluate(root + route.pages[0] + '.js');
assert.equal(typeof page.render, 'function');
assert(page.styleSheet && page.data, 'Missing page styles or data');
checkProbe(page);
const view = page.render(page);
assert.equal(view.tag, 'div');
function textValues(node) {
  const value = node.props && node.props.attrs && node.props.attrs.value;
  return [typeof value === 'function' ? value() : value].concat((node.children || []).flatMap(textValues));
}
const labels = textValues(view);
for (const label of ['P0 Queue', 'Auto 2 OK', '2/2 exact', '114 ms', 'List', 'Timer', 'Next file', 'Auto 2']) {
  assert(labels.includes(label), 'Missing packed render value: ' + label);
}
console.log('PASS: packed queue probe render bindings and labels.');

if (process.argv[3]) {
  const baseline = readBin(process.argv[3]);
  assert.equal(bundle, baseline.bundle);
  assert.deepEqual([...files.keys()].sort(), [...baseline.files.keys()].sort());
  for (const [path, content] of files) {
    if (path !== 'config.json') assert(content.equals(baseline.files.get(path)), 'Unexpected payload change: ' + path);
  }
  const expected = normalizedConfig(JSON.parse(baseline.files.get('config.json').toString('utf8')));
  assert.deepEqual(config, expected);
  console.log('PASS: only expected config fields changed; all JS and resource bytes identical.');
}
