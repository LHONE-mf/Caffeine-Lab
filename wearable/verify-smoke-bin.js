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

// Exact synthetic fixtures model a deliberately partial replacement, not a power-loss event.
const a = 'internal://app/p0_recovery_a.json';
const b = 'internal://app/p0_recovery_b.json';
const oldText = '{"version":1,"dose":80,"name":"чай"}';
const newText = '{"version":2,"dose":120,"name":"咖啡"}';
const partial = '{"version":2,"dose":120';
const disk = new Map();
let now = 1000;
let pending;
let timer;
let nextId = 0;
let calls = 0;
let inside = false;
let synchronous = false;
function respond(method,op) {
  if(method==='write') {
    disk.set(op.uri,op.text);
    op.success();
  } else if(!disk.has(op.uri)) op.fail('not found',301);
  else op.success({text:disk.get(op.uri)});
}
function enqueue(method,op) {
  assert(!inside && !pending,'Nested or parallel native call');
  assert([a,b].includes(op.uri));
  if(method==='read') {
    assert.equal(op.position,0);
    assert.equal(op.length,128);
  } else {
    assert.equal(op.append,false);
    assert(Buffer.byteLength(op.text)<=128);
    assert(op.uri===a ? op.text===oldText : [partial,newText].includes(op.text));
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
    return {writeText:op=>enqueue('write',op),readText:op=>enqueue('read',op)};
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
  assert.equal(JSON.parse(oldText).version,1);
  assert.equal(JSON.parse(newText).version,2);
  assert.throws(()=>JSON.parse(partial));
  function reopen() {
    assert(!pending && !timer);
    Object.assign(page,page.data);
    const before=calls;
    if(page.onInit) page.onInit();
    if(page.onShow) page.onShow();
    assert.equal(calls,before,'No startup I/O');
    assert.equal(page.status,'Ready - no writes');
  }
  function ignored() {
    const before=calls;
    page.old();page.partial();page.commit();page.recover();
    assert.equal(calls,before);
  }
  function callback(method,uri,fn) {
    assert(pending,'Missing native call');
    assert.equal(pending.method,method);
    const op=pending.op;
    pending=undefined;
    assert.equal(op.uri,uri);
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
  function recover() {
    page.recover();ignored();
    callback('read',a);
    assert.equal(page.status,'A EXACT');
    ignored();fire();
    callback('read',b);
    assert.equal(page.timeText,'114 ms');
  }
  disk.clear();reopen();
  page.partial();page.commit();
  assert.equal(pending,undefined);
  page.recover();
  callback('read',a);
  assert.equal(page.status,'A FAIL 301');
  ignored();
  reopen();
  page.old();ignored();
  callback('write',a);
  assert.equal(page.status,'Old A OK');
  page.partial();ignored();
  callback('write',b);
  assert.equal(page.status,'Partial B OK');
  assert.equal(disk.get(a),oldText);
  page.onHide();reopen();
  recover();
  assert.equal(page.status,'Recover A1');
  page.commit();ignored();
  callback('write',b,op=>op.fail('IO',300));
  assert.equal(page.status,'New B FAIL 300');
  assert.equal(disk.get(a),oldText);
  ignored();
  reopen();recover();
  assert.equal(page.status,'Recover A1');
  page.commit();
  callback('write',b);
  assert.equal(page.status,'New B OK');
  page.onDestroy();reopen();recover();
  assert.equal(page.status,'Recover B2');
  assert.equal(disk.get(a),oldText);
  assert.equal(disk.get(b),newText);
  reopen();
  page.recover();
  callback('read',a);
  const stale=timer.fn;
  page.onHide();
  const before=calls;
  stale();
  assert.equal(calls,before);
  assert.equal(page.status,'Cancelled');
  ignored();
  reopen();
  disk.set(b,'invalid');
  page.recover();
  callback('read',a);
  fire();callback('read',b);
  assert.equal(page.status,'B MISMATCH');
  ignored();
  disk.clear();reopen();
  synchronous=true;
  page.old();page.partial();
  assert.equal(page.status,'Partial B OK');
  page.recover();fire();
  assert.equal(page.status,'Recover A1');
  page.commit();
  page.recover();fire();
  assert.equal(page.status,'Recover B2');
  assert.equal(page.detail,'A exact / B exact');
  assert.equal(page.timeText,'114 ms');
  synchronous=false;
  console.log('PASS: exact two-slot fixtures, incomplete/new recovery, lifecycle, no startup I/O, failure and single-flight gates (mock API).');
}

if (process.argv[2] === '--source') {
  const root=__dirname+'/entry/src/main/js/MainAbility/pages/index/index';
  const source=fs.readFileSync(root+'.js','utf8');
  assert(source.includes("import file from '@system.file';"));
  const transformed=source.replace("import file from '@system.file';","var file = requireNative('system.file');")
    .replace('export default {','({').replace(/};\s*$/,'})');
  const page=vm.runInContext(transformed,context,{filename:root+'.js',timeout:1000});
  const hml=fs.readFileSync(root+'.hml','utf8');
  for(const [method,label] of [['old','Old A'],['partial','Partial B'],['recover','Recover'],['commit','New B']]) {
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
for (const label of ['P0 Recovery', 'Recover B2', 'A exact / B exact', '114 ms', 'Old A', 'Partial B', 'Recover', 'New B']) {
  assert(labels.includes(label), 'Missing packed render value: ' + label);
}
console.log('PASS: packed two-slot recovery probe render bindings and labels.');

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
