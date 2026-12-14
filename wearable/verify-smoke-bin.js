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
assert.equal(config.app.version.code, 8);
assert.equal(config.app.version.name, '0.1.7');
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
const stored = new Map();
let timer;
let native;
let fault;
let writes = 0;
function issue(op) {
  assert(!timer && !native, 'Concurrent file call');
  assert(op.uri.startsWith('internal://app/cl2_'));
  if (op.text === undefined) {
    assert.equal(op.position,0);
    assert.equal(op.length,4096);
  } else {
    assert.equal(op.append,false);
    assert(Buffer.byteLength(op.text)<=4096);
    writes++;
  }
  native = op;
}
function drain() {
  let n=0;
  while (timer) {
    assert(++n<100);
    const fn = timer;
    timer = null;
    fn();
    assert(native);
    const op = native;
    native = null;
    if (op.text !== undefined) {
      if (fault) { fault=false; op.fail('quota',302); }
      else { stored.set(op.uri,op.text); op.success(); }
    } else if (stored.has(op.uri)) op.success({text:stored.get(op.uri)});
    else op.fail('missing',301);
    op.fail('duplicate',300);
  }
  assert(!native && !page.busy);
}
const context = vm.createContext({
  ViewModel,
  _c: (tag, props, children) => ({ tag, props, children }),
  requireNative: name => {
    assert.equal(name,'system.file');
    return {readText:issue,writeText:issue};
  },
  setTimeout(fn,delay) {
    assert.equal(delay,100);
    assert(!timer && !native);
    timer=fn;
    return 1;
  },
  clearTimeout() { timer=null; }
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
let page;
function launch(path=root + route.pages[0] + '.js') {
  page = evaluate(path);
  assert.equal(typeof page.render, 'function');
  assert(page.styleSheet && page.data, 'Missing page styles or data');
  Object.assign(page, page.data);
  page.onInit();
  page.onShow();
  drain();
}
function checkText(expectedToday, expectedRemaining) {
  const view = page.render(page);
  assert.equal(view.tag, 'div');
  assert.equal(view.children[0].props.attrs.value(), 'Caffeine Lab');
  assert.equal(view.children[1].props.attrs.value(), expectedToday);
  assert.equal(view.children[2].props.attrs.value(), expectedRemaining);
  assert.equal(view.children[4].props.attrs.value(), page.thresholdText);
  assert.equal(view.children[7].props.attrs.value(), page.status);
  assert.equal(view.children[6].children[1].props.attrs.value(),page.limitText);
  for (const control of [...view.children[5].children,...view.children[6].children,view.children[7]]) {
    assert(control.props.onBubbleEvents.click);
  }
}
function tap(row,i) {
  const controls = page.render(page).children[row];
  const button = i === undefined ? controls : controls.children[i];
  button.props.onBubbleEvents.click.call(page);
}
function save(row,i) {
  tap(row,i);
  assert.equal(page.status,'Saving...');
  drain();
  assert.ok(page.status.startsWith('P3 / Saved'),page.status);
}
launch();
assert.equal(writes,0);
assert.equal(page.status,'P3 / Ready');
checkText('Today: 0 mg','0 mg');
tap(5,1);
tap(5,1);
drain();
checkText('Today: 100 mg','100 mg');
assert.equal(page.thresholdText,'25 mg in 10h 15m');
save(6,1);
assert.equal(page.limitText,'Limit 100');
page.onDestroy();
launch();
checkText('Today: 100 mg','100 mg');
assert.equal(page.limitText,'Limit 100');
vm.runInContext('Date.now = function () { return 1765368600000; };', context);
page.onShow();
drain();
checkText('Today: 100 mg','99 mg');
assert.equal(page.thresholdText,'25 mg in 10h 5m');
vm.runInContext('Date.now = function () { return 1765386000000; };', context);
page.onShow();
drain();
checkText('Today: 100 mg','52 mg');
assert.equal(page.thresholdText,'25 mg in 5h 15m');
save(6,0);
vm.runInContext('Date.now = function () { return 1765368000000; };', context);
save(5,0);
checkText('Today: 60 mg','60 mg');
save(5,1);
save(5,2);
checkText('Today: 310 mg','310 mg');
assert.equal(page.thresholdText,'25 mg in 18h 25m');
save(6,0);
checkText('Today: 160 mg','160 mg');
fault=true;
tap(5,2);
drain();
assert.equal(page.status,'Tap to reload');
assert.equal(page.remainingText,'--');
tap(7);
drain();
checkText('Today: 160 mg','160 mg');
vm.runInContext('Date.now = function () { return 1765386000000; };', context);
page.onShow();
drain();
checkText('Today: 160 mg','83 mg');
save(6,0);
save(6,0);
tap(6,0);
drain();
assert.equal(page.status,'Nothing to undo');
page.onDestroy();
launch();
checkText('Today: 0 mg','0 mg');
assert.equal(page.thresholdText,'At or below 25 mg');
tap(8);
function control(row,index) {
  const part=page.render(page).children[row];
  return (index===undefined?part:part.children[index]).props.attrs.value();
}
assert.equal(control(8),'Back');
assert.equal(control(1),'Espresso');
assert.equal(control(5,1),'Add');
tap(5,2);
assert.equal(control(1),'Filter coffee');
tap(6,1);
assert.equal(control(2),'135 mg');
tap(5,1);
tap(5,1);
drain();
checkText('Today: 135 mg','135 mg');
tap(8);
tap(5,2);
save(6,0);
page.onDestroy();
launch();
tap(8);
assert.equal(control(1),'Filter coffee');
assert.equal(control(6,0),'Unfavorite');
tap(8);
drain();
save(6,0);
checkText('Today: 0 mg','0 mg');
console.log('PASS: packed P3 catalog, servings, favorite, persistence, restart, limit, duplicate tap, failed write, P1 M01, undo and bindings.');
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

// Optional cross-version check against the actual accepted BIN, without
// checking binary artifacts into the repository or requiring them in CI.
if (process.env.P2_BIN) {
  const prior=readBin(process.env.P2_BIN);
  assert.equal(prior.bundle,bundle);
  assert.equal(JSON.parse(prior.files.get('config.json')).app.version.code,7);
  const oldPath=root+'pages/index/index.js';
  files.set('prior.js',prior.files.get(oldPath));
  page.onDestroy();
  stored.clear();
  launch('prior.js');
  assert.equal(page.status,'P2 / Ready');
  tap(6,1); drain();
  tap(5,0); drain();
  tap(5,1); drain();
  checkText('Today: 160 mg','160 mg');
  page.onDestroy();
  const oldFiles=new Map(stored);
  launch();
  assert.deepEqual(stored,oldFiles);
  checkText('Today: 160 mg','160 mg');
  assert.equal(page.limitText,'Limit 100');
  tap(8);
  save(5,1);
  checkText('Today: 240 mg','240 mg');
  page.onDestroy();
  launch();
  save(6,0);
  checkText('Today: 160 mg','160 mg');
  save(6,0);
  checkText('Today: 60 mg','60 mg');
  console.log('PASS: packed P2 to P3 with shared simulated files, zero migration writes, mixed undo.');
}
