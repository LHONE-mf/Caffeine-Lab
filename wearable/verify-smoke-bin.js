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

// The mock supports immediate and deferred callbacks. No callback may start I/O.
let now = 1000;
let pending;
let callCount = 0;
let inNative = false;
let synchronous = false;
let stored = '';
function enqueue(method, options) {
  assert(!inNative && !pending, 'Nested or parallel native call');
  assert.equal(options.uri, 'internal://app/p0_16k.txt');
  callCount++;
  const op = {method, options};
  if (synchronous) {
    inNative = true;
    now += 7;
    if (method === 'write') {
      stored = options.text;
      options.success();
    } else if (method === 'read') options.success({text: stored.slice(options.position, options.position + options.length)});
    else options.success();
    inNative = false;
  } else pending = op;
}
const file = {
  writeText: options => enqueue('write', options),
  readText: options => enqueue('read', options),
  delete: options => enqueue('delete', options)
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
    assert.equal(page.size, 2048);
    assert.equal(page.offset, 0);
    assert.equal(page.status, 'Ready - no writes');
  }
  function callback(method, fn) {
    assert.equal(pending.method, method);
    const options = pending.options;
    pending = undefined;
    const before = callCount;
    inNative = true;
    now += 7;
    fn(options);
    inNative = false;
    assert.equal(callCount, before, 'Callback started I/O');
    assert.equal(page.busy, false);
    assert.equal(page.timeText, '7 ms');
  }
  function ignored() {
    const before = callCount;
    page.write();
    page.read();
    page.next();
    page.remove();
    assert.equal(callCount, before);
  }
  reset();
  page.read();
  page.next();
  page.remove();
  assert.equal(callCount, 0);
  page.write();
  ignored();
  callback('write', op => op.fail('I/O', 300));
  assert.equal(page.status, 'Write FAIL 300');
  ignored();

  reset();
  page.write();
  callback('write', op => op.success());
  page.read();
  callback('read', op => op.success({text: 'wrong'}));
  assert.equal(page.status, 'Read MISMATCH');
  ignored();

  reset();
  synchronous = true;
  page.write();
  assert.equal(page.status, 'Write OK');
  page.read();
  assert.equal(page.status, 'Read EXACT');
  assert.equal(page.busy, false);
  synchronous = false;

  reset();
  for (const size of [2048, 4096, 8192, 16384]) {
    assert.equal(page.size, size);
    page.write();
    assert.equal(page.status, 'Write pending');
    ignored();
    callback('write', op => {
      assert.equal(op.append, false);
      assert.equal(Buffer.byteLength(op.text), size);
      for (let position = 0; position < size; position += 4096) {
        const length = Math.min(4096, size - position);
        const expected = ('0123456789ABCDE' + String(position / 4096)).repeat(length / 16);
        assert.equal(op.text.slice(position, position + length), expected);
      }
      stored = op.text;
      op.success();
    });
    assert.equal(page.status, 'Write OK');
    page.next();
    assert.equal(page.size, size);
    for (let position = 0; position < size; position += 4096) {
      const length = Math.min(4096, size - position);
      assert.equal(page.offset, position);
      page.read();
      ignored();
      callback('read', op => {
        assert.equal(op.position, position);
        assert.equal(op.length, Math.min(4096, length + (position + length === size ? 1 : 0)));
        assert(op.length <= 4096);
        op.success({text: stored.slice(op.position, op.position + op.length)});
      });
      const last = position + length === size;
      assert.equal(page.status, last ? 'Read EXACT' : 'Part EXACT');
      if (!last) {
        const before = callCount;
        page.next();
        page.remove();
        assert.equal(callCount, before);
        assert.equal(page.size, size);
        assert.equal(page.offset, position + length);
        assert.equal(page.detail, size + ' B @' + (position + length));
      }
    }
    const before = callCount;
    page.next();
    assert.equal(callCount, before);
    assert.equal(page.size, Math.min(size * 2, 16384));
  }
  page.remove();
  callback('delete', op => op.success());
  assert.equal(page.status, 'Delete OK');
  ignored();
  // A wrong chunk at a nonzero offset must stop, even if it matches chunk zero.
  reset();
  for (const size of [2048, 4096, 8192]) {
    page.write();
    callback('write', op => { stored = op.text; op.success(); });
    page.read();
    callback('read', op => op.success({text: stored.slice(0, op.length)}));
    if (size === 8192) {
      assert.equal(page.status, 'Part EXACT');
      page.read();
      callback('read', op => {
        assert.equal(op.position, 4096);
        op.success({text: stored.slice(0, 4096)});
      });
      assert.equal(page.status, 'Read MISMATCH');
      ignored();
    } else page.next();
  }
  reset();
  for (const size of [2048, 4096, 8192, 16384]) {
    page.write();
    callback('write', op => { stored = op.text; op.success(); });
    for (let position = 0; position < size; position += 4096) {
      page.read();
      callback('read', op => op.success({text: stored.slice(op.position, op.position + op.length)}));
    }
    page.next();
  }
  page.remove();
  callback('delete', op => op.success());
  assert.equal(page.status, 'Delete OK');
  console.log('PASS: explicit operations, synchronous/deferred callbacks, 2/4/8/16 KiB, distinct positional chunks, error/mismatch halt, cleanup (mock API).');
}

if (process.argv[2] === '--source') {
  const root = __dirname + '/entry/src/main/js/MainAbility/pages/index/index';
  const source = fs.readFileSync(root + '.js', 'utf8');
  assert(source.includes("import file from '@system.file';"));
  const transformed = source.replace("import file from '@system.file';", "var file = requireNative('system.file');")
    .replace('export default {', '({').replace(/};\s*$/, '})');
  const page = vm.runInContext(transformed, context, {filename: root + '.js', timeout: 1000});
  const hml = fs.readFileSync(root + '.hml', 'utf8');
  for (const [method, label] of [['write','Write'],['read','Read'],['next','Next size'],['remove','Delete']]) {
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
for (const label of ['P0 16K', 'Delete OK', '16384 bytes', '7 ms', 'Write', 'Read', 'Next size', 'Delete']) {
  assert(labels.includes(label), 'Missing packed render value: ' + label);
}
console.log('PASS: packed bounded-probe render bindings and labels.');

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
