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

const { bundle, files } = readBin(process.argv[2]);
const config = JSON.parse(files.get('config.json').toString('utf8'));
assert.equal(config.app.bundleName, bundle);
assert.equal(bundle, 'com.lhonemf.caffeinelab');
assert.equal(config.app.version.code, 6);
assert.equal(config.app.apiVersion.target % 1000, 21);
assert.equal(config.app.apiVersion.compatible % 1000, 18);
assert(files.has('/assets/entry/resources.index'));
for (const name of ['icon.png', 'icon_small.png']) {
  assert(files.get('/assets/entry/resources/base/media/' + name).length > 0);
}
const moduleConfig = config.module;
const ability = moduleConfig.abilities.find(item => item.name === moduleConfig.mainAbility);
assert(ability, 'Missing main ability');
const route = moduleConfig.js.find(item => item.name === ability.name);
assert(route && route.pages.length, 'Missing initial page');
assert.deepEqual(route.pages, ['pages/index/index']);
const root = '/assets/js/' + ability.srcPath + '/';

function ViewModel(options) {
  assert(options && typeof options === 'object', 'Missing ViewModel options');
  Object.assign(this, options);
}
const context = vm.createContext({
  ViewModel,
  _c: (tag, props, children) => ({ tag, props, children })
});
function evaluate(path) {
  assert(files.has(path), 'Missing BIN entry: ' + path);
  const model = vm.runInContext(files.get(path).toString('utf8'), context, {
    filename: path, timeout: 1000
  });
  assert(model instanceof ViewModel, path + ' did not return a ViewModel');
  return model;
}
vm.runInContext('Date.now = function () { return 1765368000000; };', context);
const app = evaluate(root + 'app.js');
assert.equal(typeof app.onCreate, 'function');
assert.equal(typeof app.onDestroy, 'function');
const page = evaluate(root + route.pages[0] + '.js');
assert.equal(typeof page.render, 'function');
assert(page.styleSheet && page.data, 'Missing page styles or data');
Object.assign(page, page.data);
function checkText(expectedToday, expectedRemaining) {
  const view = page.render(page);
  assert.equal(view.tag, 'div');
  assert.equal(view.children[0].props.attrs.value(), 'Caffeine Lab');
  assert.equal(view.children[1].props.attrs.value(), expectedToday);
  assert.equal(view.children[2].props.attrs.value(), expectedRemaining);
  assert.equal(view.children[4].props.attrs.value(), page.thresholdText);
  assert.equal(view.children[7].props.attrs.value(), 'P1 / Session only');
  for (const control of [...view.children[5].children, view.children[6]]) {
    assert(control.props.onBubbleEvents.click);
  }
}
page.onInit();
checkText('Today: 0 mg', '0 mg');
page.add100();
checkText('Today: 100 mg', '100 mg');
assert.equal(page.thresholdText, '25 mg in 10h 15m');
vm.runInContext('Date.now = function () { return 1765368600000; };', context);
page.onShow();
checkText('Today: 100 mg', '99 mg');
assert.equal(page.thresholdText, '25 mg in 10h 5m');
vm.runInContext('Date.now = function () { return 1765386000000; };', context);
page.onShow();
checkText('Today: 100 mg', '52 mg');
assert.equal(page.thresholdText, '25 mg in 5h 15m');
page.undo();
vm.runInContext('Date.now = function () { return 1765368000000; };', context);
page.add60();
checkText('Today: 60 mg', '60 mg');
page.add100();
page.add150();
checkText('Today: 310 mg', '310 mg');
assert.equal(page.thresholdText, '25 mg in 18h 25m');
page.undo();
checkText('Today: 160 mg', '160 mg');
vm.runInContext('Date.now = function () { return 1765386000000; };', context);
page.onShow();
checkText('Today: 160 mg', '83 mg');
page.undo();
page.undo();
page.undo();
checkText('Today: 0 mg', '0 mg');
assert.equal(page.thresholdText, 'At or below 25 mg');
console.log('PASS: packed P1 M01, page add, undo, decay and render bindings.');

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
