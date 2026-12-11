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
let clock = 0;
const context=vm.createContext({
  ViewModel,
  Date: {now:()=>++clock},
  _c:(tag,props,children)=>({tag,props,children:(children||[]).filter(Boolean)}),
  _i:(condition,render)=>condition()?render():null
});
function checkProbe(page) {
  Object.assign(page,page.data);
  assert.equal(page.title,'P0 Chart 3');
  assert.equal(page.status,'17 x2 baseline');
  function checkSeries(points,count,scale) {
    assert.equal(page.points,points);
    const data=page['data'+points];
    const ops=page['ops'+points];
    assert.equal(ops.xAxis.max,points===17?16:points);
    assert.equal(ops.yAxis.max,160);
    assert.equal(ops.series.lineStyle.smooth,false);
    assert.equal(data.length,count);
    for(const series of data) {
      assert.equal(series.data.length,points);
      assert.equal(series.gradient,false);
      assert(series.data.every(value=>Number.isInteger(value)&&value>=0&&value<=160));
    }
    for(let i=0;i<points;i++) {
      assert(data[1].data[i]<=data[0].data[i]);
      if(count===4) {
        assert(data[3].data[i]<=data[0].data[i]);
        assert(data[2].data[i]>=data[0].data[i]);
      }
    }
    const baseR=[0,0,80,74,68,62,56,51,131,119,108,98,89,80,72,65,58];
    const baseM=[0,0,0,38,53,55,53,49,45,79,99,94,86,78,70,63,56];
    function expected(base,i) {
      const x=i*16/(points-1);
      const left=Math.floor(x);
      return Math.round(scale*(base[left]+(x-left)*(base[Math.min(16,left+1)]-base[left])));
    }
    for(let i=0;i<points;i++) {
      const r=expected(baseR,i);
      assert.equal(data[0].data[i],r);
      assert.equal(data[1].data[i],expected(baseM,i));
      if(count===4) {
        assert.equal(data[2].data[i],Math.round(r*1.2));
        assert.equal(data[3].data[i],Math.round(r*0.8));
      }
    }
    assert.equal(data[0].data[0],0);
    assert.equal(data[0].data[points-1],Math.round(58*scale));
    assert.equal(data[1].data[points-1],Math.round(56*scale));
    if(page.render) checkView(page);
  }
  checkSeries(17,2,1);
  assert.equal(page.data17[0].data[8],131);
  assert.equal(page.data17[1].data[8],45);
  page.tap();
  assert.equal(page.events,'Tap 1 / Update 0');
  page.load128();
  assert.equal(page.points,17);
  assert.equal(page.status,'64 first');
  page.load64();
  assert.equal(page.status,'64 x2 JS 1ms');
  checkSeries(64,2,1);
  page.load128();
  checkSeries(128,2,1);
  page.range();
  checkSeries(128,4,1);
  page.update();
  assert.equal(page.events,'Tap 1 / Update 1');
  checkSeries(128,4,0.8);
  page.update();
  checkSeries(128,4,1);
  page.prev();
  assert.equal(page.selected,0);
  for(let i=0;i<130;i++) page.next();
  assert.equal(page.selected,127);
  assert.equal(page.detail,'i127 R58 M56');
  page.prev();
  assert.equal(page.selected,126);
  page.tap();
  assert.equal(page.events,'Tap 2 / Update 2');
  page.load64();
  assert.equal(page.selected,0);
  assert.equal(page.detail,'i0 R0 M0');
  checkSeries(64,4,1);
  page.range();
  checkSeries(64,2,1);
  page.load128();
  checkSeries(128,2,1);
  page.range();
  checkSeries(128,4,1);
  assert.equal(page.data17.length,2);
  assert.equal(page.data64.length,2);
  console.log('PASS: bounded 17/64/128 samples, range, refresh, point bounds and separate chart tap counter.');
}
function checkView(page) {
  const view=page.render(page);
  assert.equal(view.tag,'div');
  function nodes(node) {
    return [node].concat((node.children||[]).flatMap(nodes));
  }
  function valueOf(value) { return typeof value==='function'?value():value; }
  const all=nodes(view);
  const charts=all.filter(node=>node.tag==='chart');
  assert.equal(charts.length,1,'Expected one conditional chart');
  const attrs=charts[0].props.attrs;
  assert.equal(valueOf(attrs.options).xAxis.max,page['ops'+page.points].xAxis.max);
  assert.equal(valueOf(attrs.datasets).length,page['data'+page.points].length);
  assert.equal(valueOf(attrs.datasets)[0].data.length,page.points);
  const bindings = [['64','load64'],['128','load128'],['Range','range'],['Prev','prev'],['Next','next'],['Update','update']];
  function checkClick(node,method) {
    const events=node.props.onBubbleEvents;
    const click=events && events.click;
    assert(typeof click==='function'||click===method,
      'Missing or invalid packed click for '+method+'; events='+Object.keys(events||{}).join(',')+'; value='+String(click));
    assert.equal(typeof page[method],'function');
  }
  checkClick(charts[0],'tap');
  for(const [label,method] of bindings) {
    const control=all.find(node=>node.tag==='text'&&valueOf(node.props&&node.props.attrs&&node.props.attrs.value)===label);
    assert(control,'Missing control: '+label);
    checkClick(control,method);
  }
  const labels=all.map(node=>valueOf(node.props&&node.props.attrs&&node.props.attrs.value));
  for(const label of [page.title,page.status,page.events,page.detail,'64','128','Range','Prev','Next','Update']) {
    assert(labels.includes(label),'Missing packed render value: '+label);
  }
}
if(process.argv[2]==='--source') {
  const root=__dirname+'/entry/src/main/js/MainAbility/pages/index/index';
  const source=fs.readFileSync(root+'.js','utf8');
  assert(!source.includes('import '),'Chart probe must not use a native storage module');
  const transformed=source.replace('export default {','({').replace(/};\s*$/,'})');
  const page=vm.runInContext(transformed,context,{filename:root+'.js',timeout:1000});
  const hml=fs.readFileSync(root+'.hml','utf8');
  for(const points of [17,64,128]) {
    assert(hml.includes('if="{{ points === '+points+' }}"'));
    assert(hml.includes('type="line" options="{{ ops'+points+' }}" datasets="{{ data'+points+' }}" onclick="tap"'));
  }
  for(const handler of ['load64','load128','range','prev','next','update']) {
    assert(hml.includes('onclick="'+handler+'"'));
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
console.log('PASS: packed conditional chart render bindings and labels.');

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
