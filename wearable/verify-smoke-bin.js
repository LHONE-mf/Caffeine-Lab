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

// Preseed only the file from the earlier version. No write operation is exposed.
const originalUri = 'internal://app/p0_utf8.json';
const copyUri = 'internal://app/p0_utf8_copy.json';
const movedUri = 'internal://app/p0_utf8_moved.json';
const originalBytes = Buffer.from('{"s":"' + '0123456789ABCDEF'.repeat(256).slice(0,4089) + 'я茶Z"}');
const expected = [
  ['get',originalUri], ['readText',originalUri,0,4095], ['readText',originalUri,4095,8],
  ['copy',originalUri,copyUri],
  ['get',copyUri], ['readText',copyUri,0,4095], ['readText',copyUri,4095,8],
  ['move',copyUri,movedUri], ['get',copyUri],
  ['get',movedUri], ['readText',movedUri,0,4095], ['readText',movedUri,4095,8]
];
let disk;
let now = 1000;
let pending;
let callCount = 0;
let insideCallback = false;
let synchronous = false;
function respond(method, op) {
  const source = disk.get(op.uri || op.srcUri);
  if (!source) return op.fail('not found', 301);
  if (method === 'get') op.success({length:source.length,type:'file'});
  else if (method === 'readText') op.success({text:source.subarray(op.position,op.position+op.length).toString('utf8')});
  else {
    disk.set(op.dstUri, Buffer.from(source));
    if (method === 'move') disk.delete(op.srcUri);
    op.success(op.dstUri);
  }
}
function enqueue(method, options) {
  assert(!insideCallback && !pending, 'Nested or parallel native call');
  callCount++;
  if (synchronous) {
    insideCallback = true;
    now += 7;
    respond(method,options);
    insideCallback = false;
  } else pending = {method,options};
}
const file = {
  get: op => enqueue('get',op),
  readText: op => enqueue('readText',op),
  copy: op => enqueue('copy',op),
  move: op => enqueue('move',op)
};
function ViewModel(options) {
  assert(options && typeof options === 'object', 'Missing ViewModel options');
  Object.assign(this,options);
}
const context = vm.createContext({
  ViewModel,
  _c: (tag,props,children) => ({tag,props,children}),
  requireNative: name => {assert.equal(name,'system.file');return file;},
  Date:{now:()=>now}
});
function checkProbe(page) {
  assert.equal(originalBytes.length,4103);
  assert.equal(JSON.parse(originalBytes.toString()).s.slice(-3),'я茶Z');
  function reset() {
    Object.assign(page,page.data);
    disk = new Map([[originalUri,originalBytes]]);
    const before = callCount;
    if (page.onInit) page.onInit();
    if (page.onShow) page.onShow();
    assert.equal(callCount,before);
    assert.equal(page.step,0);
    assert.equal(page.status,'Ready - no writes');
  }
  function ignored() {
    const before=callCount;
    page.advance();
    assert.equal(callCount,before);
  }
  function step(index, inject) {
    page.advance();
    ignored();
    const [method,uri,position,length]=expected[index];
    assert.equal(pending.method,method);
    const op=pending.options;
    pending=undefined;
    if(method==='copy'||method==='move') {
      assert.equal(op.srcUri,uri);
      assert.equal(op.dstUri,position);
      assert.equal(op.uri,undefined);
    } else {
      assert.equal(op.uri,uri);
      if(method==='get') assert.equal(op.recursive,false);
      else {
        assert.equal(op.position,position);
        assert.equal(op.length,length);
        assert(op.position+op.length<=4103 && op.length<=4096);
      }
    }
    const before=callCount;
    insideCallback=true;
    now+=7;
    if(inject) inject(op);
    else respond(method,op);
    insideCallback=false;
    assert.equal(callCount,before,'Callback started I/O');
    assert.equal(page.busy,false);
    assert.equal(page.timeText,'7 ms');
  }
  reset();
  disk.clear();
  step(0);
  assert.equal(page.status,'Old size FAIL 301');
  ignored();
  reset();
  step(0,op=>op.success({length:4102,type:'file'}));
  assert.equal(page.status,'Old size MISMATCH');
  ignored();
  reset();
  step(0);
  step(1,op=>op.success({text:'bad'}));
  assert.equal(page.status,'Old first MISMATCH');
  ignored();
  reset();
  for(let i=0;i<8;i++) step(i);
  step(8,op=>op.success({length:4103,type:'file'}));
  assert.equal(page.status,'Source still exists');
  ignored();
  reset();
  synchronous=true;
  for(let i=0;i<12;i++) page.advance();
  assert.equal(page.status,'Moved tail OK');
  synchronous=false;
  reset();
  for(let i=0;i<12;i++) {
    step(i);
    assert.equal(page.step,i+1);
    assert.equal(page.stopped,false);
  }
  assert.equal(page.status,'Moved tail OK');
  assert.equal(page.detail,'Done - files retained');
  assert(disk.get(originalUri).equals(originalBytes));
  assert(disk.get(movedUri).equals(originalBytes));
  assert(!disk.has(copyUri));
  ignored();
  console.log('PASS: update read-before-copy, exact copy/move bytes, source absence, no EOF calls, synchronous/deferred callbacks and stop gates (mock API).');
}

if (process.argv[2] === '--source') {
  const root = __dirname + '/entry/src/main/js/MainAbility/pages/index/index';
  const source = fs.readFileSync(root + '.js', 'utf8');
  assert(source.includes("import file from '@system.file';"));
  const transformed = source.replace("import file from '@system.file';", "var file = requireNative('system.file');")
    .replace('export default {', '({').replace(/};\s*$/, '})');
  const page = vm.runInContext(transformed, context, {filename: root + '.js', timeout: 1000});
  assert(fs.readFileSync(root + '.hml','utf8').includes('onclick="advance">Step</text>'));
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
for (const label of ['P0 Update', 'Moved tail OK', 'Done - files retained', '7 ms', 'Step']) {
  assert(labels.includes(label), 'Missing packed render value: ' + label);
}
console.log('PASS: packed update probe render bindings and labels.');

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
