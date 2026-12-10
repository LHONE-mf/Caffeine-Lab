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

// The filesystem and timer mocks are deterministic, not hardware evidence.
const originalUri = 'internal://app/p0_utf8.json';
const movedUri = 'internal://app/p0_utf8_moved.json';
const copyUri = 'internal://app/p0_utf8_copy.json';
const bytes = Buffer.from('{"s":"' + '0123456789ABCDEF'.repeat(256).slice(0,4089) + 'я茶Z"}');
let now = 1000;
let pending;
let timer;
let nextId = 0;
let calls = 0;
let inside = false;
let synchronous = false;
let copyExists = true;
function respond(method,op) {
  if(op.uri===copyUri && !copyExists) {
    op.fail('not found',301);
    return;
  }
  if(method==='get') op.success({length:bytes.length,type:'file'});
  else op.success({text:bytes.subarray(op.position,op.position+op.length).toString('utf8')});
}
function enqueue(method,op) {
  assert(!inside && !pending,'Nested or parallel native call');
  assert([originalUri,movedUri,copyUri].includes(op.uri));
  if(method==='read') {
    assert(op.length<=4096 && op.position+op.length<=bytes.length);
    assert(op.position===0 ? op.length===4095 : op.position===4095 && op.length===8);
  }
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
    return {get:op=>enqueue('get',op),readText:op=>enqueue('read',op)};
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
  assert.equal(bytes.length,4103);
  function reset() {
    assert(!pending && !timer);
    Object.assign(page,page.data);
    copyExists=true;
    const before=calls;
    if(page.onInit) page.onInit();
    if(page.onShow) page.onShow();
    assert.equal(calls,before);
    assert.equal(page.status,'Ready - read only');
  }
  function ignored() {
    const before=calls;
    page.check();page.auto();
    assert.equal(calls,before);
  }
  function callback(method,uri,position,fn) {
    assert(pending,'Missing native call');
    assert.equal(pending.method,method);
    const op=pending.op;
    pending=undefined;
    assert.equal(op.uri,uri);
    if(method==='get') assert.equal(op.recursive,false);
    else assert.equal(op.position,position);
    const before=calls;
    inside=true;
    now+=7;
    if(fn) fn(op); else respond(method,op);
    inside=false;
    assert.equal(calls,before,'Callback started native I/O');
    return op;
  }
  function fire() {
    assert(!inside && timer);
    const fn=timer.fn;
    timer=undefined;
    now+=100;
    fn();
  }
  function checkCopy() {
    page.check();ignored();
    callback('get',copyUri);
    assert.equal(page.status,'Copy EXISTS');
    page.check();ignored();
    callback('read',copyUri,0);
    assert.equal(page.status,'Copy FIRST EXACT');
    page.check();ignored();
    callback('read',copyUri,4095);
    assert.equal(page.status,'Copy BOTH EXACT');
  }
  reset();
  page.auto();
  assert.equal(calls,0);
  page.check();
  callback('get',copyUri,undefined,op=>op.success({length:4102,type:'file'}));
  assert.equal(page.status,'Copy META MISMATCH');
  ignored();
  reset();
  page.check();
  callback('get',copyUri,undefined,op=>op.fail('IO',300));
  assert.equal(page.status,'Get FAIL 300');
  ignored();
  reset();
  copyExists=false;
  page.check();
  callback('get',copyUri);
  assert.equal(page.status,'Copy ABSENT 301');
  page.auto();
  callback('read',originalUri,0,op=>op.fail('IO',300));
  assert.equal(page.status,'Read 1 FAIL 300');
  ignored();
  reset();checkCopy();
  page.auto();
  callback('read',originalUri,0);
  const stale=timer.fn;
  page.onHide();
  assert.equal(timer,undefined);
  const before=calls;
  stale();
  assert.equal(calls,before);
  assert.equal(page.status,'Cancelled');
  ignored();
  reset();checkCopy();
  page.auto();
  const previous=callback('read',originalUri,0);
  previous.success({text:'bad'});
  assert.equal(page.status,'Read 1/4 OK');
  assert.equal(pending,undefined);
  fire();
  callback('read',originalUri,4095);
  fire();
  callback('read',movedUri,0);
  fire();
  callback('read',movedUri,4095,op=>op.success({text:'bad'}));
  assert.equal(page.status,'Read 4 MISMATCH');
  ignored();
  reset();checkCopy();
  page.auto();
  for(let i=0;i<4;i++) {
    callback('read',i<2?originalUri:movedUri,i%2===0?0:4095);
    if(i<3) {ignored();fire();}
  }
  assert.equal(page.status,'Auto 4 OK');
  assert.equal(page.timeText,'328 ms');
  assert.equal(page.detail,'4/4 exact - 8206 B');
  ignored();
  reset();
  synchronous=true;
  page.check();page.check();page.check();
  assert.equal(page.status,'Copy BOTH EXACT');
  page.auto();
  fire();fire();fire();
  assert.equal(page.status,'Auto 4 OK');
  assert.equal(page.timeText,'328 ms');
  synchronous=false;
  ignored();
  console.log('PASS: independent copy get/read, absent case, four bounded read-only calls, byte ranges, cancellation and no native reentry (mock API).');
}

if (process.argv[2] === '--source') {
  const root=__dirname+'/entry/src/main/js/MainAbility/pages/index/index';
  const source=fs.readFileSync(root+'.js','utf8');
  assert(source.includes("import file from '@system.file';"));
  const transformed=source.replace("import file from '@system.file';","var file = requireNative('system.file');")
    .replace('export default {','({').replace(/};\s*$/,'})');
  const page=vm.runInContext(transformed,context,{filename:root+'.js',timeout:1000});
  const hml=fs.readFileSync(root+'.hml','utf8');
  for(const [method,label] of [['check','Check'],['auto','Auto 4']]) {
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
for (const label of ['P0 Queue 4', 'Auto 4 OK', '4/4 exact - 8206 B', '328 ms', 'Check', 'Auto 4']) {
  assert(labels.includes(label), 'Missing packed render value: ' + label);
}
console.log('PASS: packed four-read queue probe render bindings and labels.');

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
