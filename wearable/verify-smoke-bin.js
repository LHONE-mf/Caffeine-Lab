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

// Exercise the same behavior on source and on the actual packed ViewModel.
let now = 1000;
let pending;
let callCount = 0;
let throwNext = false;
function enqueue(method, options) {
  assert.equal(pending, undefined, 'Parallel native call');
  callCount++;
  assert.equal(options.uri, 'internal://app/p0_storage.txt');
  if (throwNext) {
    throwNext = false;
    throw new Error('injected');
  }
  pending = { method, options };
}
const file = {
  writeText: options => enqueue('writeText', options),
  readText: options => enqueue('readText', options),
  delete: options => enqueue('delete', options)
};
function ViewModel(options) {
  assert(options && typeof options === 'object', 'Missing ViewModel options');
  Object.assign(this, options);
}
const context = vm.createContext({
  ViewModel,
  _c: (tag, props, children) => ({ tag, props, children }),
  requireNative: name => {
    assert.equal(name, 'system.file');
    return file;
  },
  Date: { now: () => now }
});
function checkProbe(page) {
  Object.assign(page, page.data);
  if (page.onInit) page.onInit();
  if (page.onShow) page.onShow();
  assert.equal(callCount, 0, 'No native operations on startup');
  assert.equal(page.status, 'Ready - no writes');
  function take(method) {
    assert.equal(pending.method, method);
    const options = pending.options;
    pending = undefined;
    now += 7;
    return options;
  }
  function check(status) {
    assert.equal(page.status, status);
    assert.equal(page.timeText, '7 ms');
    assert.equal(page.busy, false);
  }
  page.read();
  assert.equal(page.status, 'Read pending');
  assert.equal(page.busy, true);
  assert.equal(page.timeText, '-- ms');
  const before = callCount;
  page.writeA();
  page.writeB();
  page.remove();
  page.read();
  assert.equal(callCount, before, 'Repeated actions must be ignored');
  let op = take('readText');
  assert.equal(op.position, 0);
  assert.equal(op.length, 4096);
  op.fail('not found', 301);
  check('Read FAIL 301');
  assert.equal(page.detail, 'not found');

  page.writeA();
  op = take('writeText');
  assert.equal(op.append, false);
  const a = '{"id":"A","text":"ASCII-1234567890 Привет 咖啡"}';
  assert.equal(op.text, a);
  op.success();
  check('Write A OK');
  page.read();
  take('readText').success({text: a});
  check('Read A EXACT');

  page.writeB();
  op = take('writeText');
  const b = '{"id":"B","text":"OK я 茶"}';
  assert.equal(op.text, b);
  assert.equal(op.append, false);
  assert(Buffer.byteLength(a) > Buffer.byteLength(b));
  op.success();
  check('Write B OK');
  page.read();
  take('readText').success({text: b});
  check('Read B EXACT');

  for (const bad of [b + a.slice(b.length), a.slice(0, -1), a.replace('Привет', '?'), '', undefined]) {
    page.read();
    take('readText').success({text: bad});
    check('Read MISMATCH');
  }
  page.read();
  op = take('readText');
  op.fail('too large', 302);
  check('Read FAIL 302');
  page.remove();
  const deletion = take('delete');
  deletion.success();
  check('Delete OK');
  page.read();
  deletion.fail('late callback', 300);
  assert.equal(page.status, 'Read pending');
  take('readText').fail('not found', 301);
  check('Read FAIL 301');

  page.writeA();
  take('writeText').fail('IO', 300);
  check('Write A FAIL 300');
  page.remove();
  take('delete').fail('IO', 300);
  check('Delete FAIL 300');
  throwNext = true;
  page.read();
  assert.equal(page.status, 'Read THROW');
  assert.equal(page.busy, false);
  assert.equal(page.timeText, '0 ms');
  page.read();
  take('readText').success({text: a});
  check('Read A EXACT');
  console.log('PASS: startup, four operations, strict A/B, overwrite options, mismatches, errors, timing and busy guard (mock API).');
}

if (process.argv[2] === '--source') {
  const root = __dirname + '/entry/src/main/js/MainAbility/pages/index/index';
  const source = fs.readFileSync(root + '.js', 'utf8');
  assert(source.includes("import file from '@system.file';"));
  const transformed = source.replace("import file from '@system.file';", "var file = requireNative('system.file');")
    .replace('export default {', '({').replace(/};\s*$/, '})');
  const page = vm.runInContext(transformed, context, {filename: root + '.js', timeout: 1000});
  const hml = fs.readFileSync(root + '.hml', 'utf8');
  for (const [method, label] of [['writeA', 'Write A'], ['writeB', 'Write B'], ['read', 'Read'], ['remove', 'Delete']]) {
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
for (const label of ['P0 Storage', 'Read A EXACT', 'Full text matches A', '7 ms', 'Write A', 'Write B', 'Read', 'Delete']) {
  assert(labels.includes(label), 'Missing packed render value: ' + label);
}
console.log('PASS: packed storage-probe render bindings and labels.');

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
