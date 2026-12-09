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

// Deterministic queued mock: byte slicing is a test model, not device evidence.
let now = 1000;
let pending;
let callCount = 0;
function enqueue(method, options) {
  assert.equal(pending, undefined, 'Parallel native call');
  assert.equal(options.uri, 'internal://app/p0_size.txt');
  callCount++;
  pending = {method, options};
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
  Object.assign(page, page.data);
  if (page.onInit) page.onInit();
  if (page.onShow) page.onShow();
  assert.equal(callCount, 0, 'No native operations on startup');
  assert.equal(page.status, 'Ready - no writes');
  function execute(injectFailure) {
    let stored;
    const writes = [];
    const reads = [];
    page.run();
    assert.equal(page.busy, true);
    const before = callCount;
    page.run();
    assert.equal(callCount, before, 'Parallel suite must be ignored');
    let operations = 0;
    while (pending) {
      assert(++operations <= 100, 'Unbounded suite');
      const {method, options} = pending;
      pending = undefined;
      now += 7;
      if (method === 'write') {
        assert.equal(options.append, false);
        stored = Buffer.from(options.text, 'utf8');
        writes.push(stored.length);
        if (injectFailure && stored.length === 2048) options.fail('I/O', 300);
        else options.success();
      } else if (method === 'read') {
        assert(stored);
        reads.push([stored.length, options.position, options.length]);
        if (options.length > 4096) options.fail('limit', 302);
        else if (injectFailure && stored.length === 4097 && options.position === 4096) options.success({text: '?'});
        else options.success({text: stored.subarray(options.position, options.position + options.length).toString('utf8')});
      } else {
        stored = undefined;
        options.success();
      }
    }
    assert.equal(page.busy, false);
    assert.equal(stored, undefined);
    assert.deepEqual(writes, [1024,2048,4096,4097,8192,16384,8192,4101]);
    assert(reads.some(x => x[0] === 16384 && x[1] === 12288 && x[2] === 4096));
    assert(reads.some(x => x[0] === 4101 && x[1] === 4095 && x[2] === 6));
    assert(reads.some(x => x[0] === 4101 && x[1] === 4096 && x[2] === 5));
    assert.equal(page.status, 'Done - W/R ms');
    assert.equal(page.row1, '1024 OK 7/7');
    assert.equal(page.row2, injectFailure ? '2048 W!300' : '2048 OK 7/7');
    assert.equal(page.row3, '4096 OK 7/7');
    assert.equal(page.row4, injectFailure ? '4097 M@4096' : '4097 OK 7/14');
    page.next();
    assert.equal(page.pageText, '2/2');
    assert.equal(page.row1, '8192 OK 7/14');
    assert.equal(page.row2, '16384 OK 7/28');
    assert.equal(page.row3, 'L4097 FAIL 302');
    assert.equal(page.row4, 'UTF8 OK split M');
  }
  execute(true);
  execute(false);
  console.log('PASS: bounded size suite, position/length, Unicode aligned/split, injected write/read mismatch, cleanup and busy guard (mock API).');
}

if (process.argv[2] === '--source') {
  const root = __dirname + '/entry/src/main/js/MainAbility/pages/index/index';
  const source = fs.readFileSync(root + '.js', 'utf8');
  assert(source.includes("import file from '@system.file';"));
  const transformed = source.replace("import file from '@system.file';", "var file = requireNative('system.file');")
    .replace('export default {', '({').replace(/};\s*$/, '})');
  const page = vm.runInContext(transformed, context, {filename: root + '.js', timeout: 1000});
  const hml = fs.readFileSync(root + '.hml', 'utf8');
  for (const [method, label] of [['run','Run'],['next','Next']]) {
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
for (const label of ['P0 Size', 'Done - W/R ms', '8192 OK 7/14', '16384 OK 7/28', 'L4097 FAIL 302', 'UTF8 OK split M', '2/2', 'Run', 'Next']) {
  assert(labels.includes(label), 'Missing packed render value: ' + label);
}
console.log('PASS: packed size-probe render bindings and labels.');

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
