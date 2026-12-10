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

// The mock's UTF-8 decoder models expected bytes, not native device behavior.
let now = 1000;
let pending;
let callCount = 0;
let insideCallback = false;
let synchronous = false;
let stored;
function respond(method, options) {
  if (method === 'write') {
    stored = Buffer.from(options.text, 'utf8');
    options.success();
  } else if (method === 'get') {
    options.success({length: stored.length, type: 'file'});
  } else {
    options.success({text: stored.subarray(options.position, options.position + options.length).toString('utf8')});
  }
}
function enqueue(method, options) {
  assert(!insideCallback && !pending, 'Nested or parallel native call');
  assert.equal(options.uri, 'internal://app/p0_utf8.json');
  callCount++;
  if (synchronous) {
    insideCallback = true;
    now += 7;
    respond(method, options);
    insideCallback = false;
  } else pending = {method, options};
}
const file = {
  writeText: options => enqueue('write', options),
  get: options => enqueue('get', options),
  readText: options => enqueue('read', options)
};
function ViewModel(options) {
  assert(options && typeof options === 'object', 'Missing ViewModel options');
  Object.assign(this, options);
}
const context = vm.createContext({
  ViewModel,
  _c: (tag, props, children) => ({tag, props, children}),
  requireNative: name => {
    assert.equal(name, 'system.file');
    return file;
  },
  Date: {now: () => now}
});
function checkProbe(page) {
  function reset() {
    Object.assign(page, page.data);
    const before = callCount;
    if (page.onInit) page.onInit();
    if (page.onShow) page.onShow();
    assert.equal(callCount, before);
    assert.equal(page.step, 0);
    assert.equal(page.status, 'Ready - no writes');
  }
  function ignored() {
    const before = callCount;
    page.advance();
    page.split();
    assert.equal(callCount, before);
  }
  function callback(method, fn) {
    assert(pending, 'Missing native call');
    assert.equal(pending.method, method);
    const options = pending.options;
    pending = undefined;
    const before = callCount;
    insideCallback = true;
    now += 7;
    fn(options);
    insideCallback = false;
    assert.equal(callCount, before, 'Callback started I/O');
    assert.equal(page.busy, false);
    assert.equal(page.timeText, '7 ms');
  }
  function write() {
    page.advance();
    ignored();
    callback('write', op => {
      assert.equal(op.append, false);
      stored = Buffer.from(op.text, 'utf8');
      assert.equal(stored.length, 4103);
      assert.equal(stored.subarray(4095).toString('utf8'), 'я茶Z"}');
      assert.equal(JSON.parse(op.text).s.slice(-3), 'я茶Z');
      op.success();
    });
    assert.equal(page.status, 'Write OK');
  }
  function getBytes(length) {
    page.advance();
    callback('get', op => {
      assert.equal(op.recursive, false);
      op.success({length, type: 'file'});
    });
  }
  function read(position, length, result) {
    page.advance();
    ignored();
    callback('read', op => {
      assert.equal(op.position, position);
      assert.equal(op.length, length);
      assert(op.length <= 4096);
      if (result !== undefined) op.success({text: result});
      else respond('read', op);
    });
  }
  reset();
  page.split();
  assert.equal(callCount, 0);
  page.advance();
  callback('write', op => op.fail('I/O', 300));
  assert.equal(page.status, 'Write JSON FAIL 300');
  ignored();
  reset();
  write();
  getBytes(4102);
  assert.equal(page.status, 'Get M 4102');
  ignored();
  reset();
  write();
  getBytes(4103);
  assert.equal(page.status, 'Get 4103 OK');
  read(0, 4095, 'wrong');
  assert.equal(page.status, 'First MISMATCH');
  ignored();
  reset();
  synchronous = true;
  for (let i = 0; i < 5; i++) page.advance();
  assert.equal(page.status, 'EOF EMPTY');
  assert.equal(page.step, 5);
  synchronous = false;
  reset();
  write();
  getBytes(4103);
  read(0, 4095);
  assert.equal(page.status, 'First EXACT');
  read(4095, 8);
  assert.equal(page.status, 'Tail EXACT');
  page.advance();
  callback('read', op => op.fail('EOF', 202));
  assert.equal(page.status, 'Read EOF FAIL 202');
  ignored();
  reset();
  write();
  getBytes(4103);
  read(0, 4095);
  read(4095, 8);
  read(4103, 1);
  assert.equal(page.status, 'EOF EMPTY');
  assert.equal(page.detail, 'Done - Split optional');
  page.advance();
  assert.equal(pending, undefined);
  page.split();
  ignored();
  callback('read', op => {
    assert.equal(op.position, 4095);
    assert.equal(op.length, 1);
    respond('read', op);
  });
  assert.equal(page.status, 'Split REPLACE');
  assert.equal(page.detail, 'File retained');
  ignored();
  console.log('PASS: exact UTF-8 bytes, get length, aligned positions, EOF and optional split observations, no chained calls, stop on error (mock API).');
}

if (process.argv[2] === '--source') {
  const root = __dirname + '/entry/src/main/js/MainAbility/pages/index/index';
  const source = fs.readFileSync(root + '.js', 'utf8');
  assert(source.includes("import file from '@system.file';"));
  const transformed = source.replace("import file from '@system.file';", "var file = requireNative('system.file');")
    .replace('export default {', '({').replace(/};\s*$/, '})');
  const page = vm.runInContext(transformed, context, {filename: root + '.js', timeout: 1000});
  const hml = fs.readFileSync(root + '.hml', 'utf8');
  for (const [method, label] of [['advance','Step'],['split','Split']]) {
    assert(hml.includes('onclick="' + method + '">' + label + '</text>'), 'Missing HML action ' + method);
  }
  checkProbe(page);
  process.exit(0);
}

const { bundle, files } = readBin(process.argv[2]);
const config = JSON.parse(files.get('config.json').toString('utf8'));
assert.equal(config.app.bundleName, bundle);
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
for (const label of ['P0 UTF8', 'Split REPLACE', 'File retained', '7 ms', 'Step', 'Split']) {
  assert(labels.includes(label), 'Missing packed render value: ' + label);
}
console.log('PASS: packed UTF-8 probe render bindings and labels.');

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
