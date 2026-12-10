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

// Source and packed checks verify data and bindings, not the native chart renderer.
function ViewModel(options) { Object.assign(this,options); }
const context=vm.createContext({
  ViewModel,
  _c:(tag,props,children)=>({tag,props,children})
});
function checkProbe(page) {
  Object.assign(page,page.data);
  assert.equal(page.title,'P0 Chart');
  assert.equal(page.status,'2 lines - tap chart');
  assert.equal(page.lineOps.xAxis.max,16);
  assert.equal(page.lineOps.yAxis.max,160);
  assert.equal(page.lineOps.series.lineStyle.smooth,false);
  function checkSeries(count) {
    assert.equal(page.lineData.length,count);
    for(const series of page.lineData) {
      assert.equal(series.data.length,17);
      assert.equal(series.gradient,false);
      assert(series.data.every(value=>Number.isInteger(value)&&value>=0&&value<=160));
    }
    assert.equal(page.lineData[0].data[8],131);
    assert.equal(page.lineData[1].data[8],45);
    if(count===4) {
      for(let i=0;i<17;i++) {
        assert(page.lineData[3].data[i]<=page.lineData[0].data[i]);
        assert(page.lineData[2].data[i]>=page.lineData[0].data[i]);
      }
    }
  }
  checkSeries(2);
  page.tap();
  assert.equal(page.status,'Chart tap 1');
  for(let i=0;i<3;i++) {
    page.range();
    assert.equal(page.showRange,true);
    assert.equal(page.status,'4 lines - tap chart');
    checkSeries(4);
    page.range();
    assert.equal(page.showRange,false);
    checkSeries(2);
  }
  page.range();
  page.tap();
  assert.equal(page.taps,2);
  assert.equal(page.status,'Chart tap 2');
  checkSeries(4);
  console.log('PASS: bounded synthetic datasets, two/four series, range toggle and click handler.');
}
if(process.argv[2]==='--source') {
  const root=__dirname+'/entry/src/main/js/MainAbility/pages/index/index';
  const source=fs.readFileSync(root+'.js','utf8');
  assert(!source.includes('import '),'Chart probe must not use a native storage module');
  const transformed=source.replace('export default {','({').replace(/};\s*$/,'})');
  const page=vm.runInContext(transformed,context,{filename:root+'.js',timeout:1000});
  const hml=fs.readFileSync(root+'.hml','utf8');
  assert(hml.includes('type="line" options="{{ lineOps }}" datasets="{{ lineData }}" onclick="tap"'));
  assert(hml.includes('onclick="range">Range</text>'));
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
for (const label of ['P0 Chart', 'Chart tap 2', 'R bounds added', 'Past | Now | Future', 'Range']) {
  assert(labels.includes(label), 'Missing packed render value: ' + label);
}
function hasChart(node) {
  return node.tag === 'chart' || (node.children || []).some(hasChart);
}
assert(hasChart(view),'Missing compiled chart component');
console.log('PASS: packed chart component, render bindings and labels.');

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
