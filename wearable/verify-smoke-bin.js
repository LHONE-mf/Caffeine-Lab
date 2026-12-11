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

// Native event delivery and focus are verified on the device, not by this mock.
function ViewModel(options) { Object.assign(this,options); }
const context=vm.createContext({
  ViewModel,
  _c:(tag,props,children)=>({tag,props,children:(children||[]).filter(Boolean)})
});
function checkProbe(page) {
  Object.assign(page,page.data);
  const calls=[];
  page.$refs={knob:{rotation(options){calls.push(options.focus);}}};
  assert.equal(page.title,'P0 Gestures');
  assert.equal(page.pageText,'Page 2 / 3');
  if(page.onShow)page.onShow();
  assert.equal(calls.length,0);
  page.swipe({direction:'left'});assert.equal(page.pageIndex,3);
  page.swipe({direction:'left'});assert.equal(page.pageIndex,3);
  page.swipe({direction:'right'});assert.equal(page.pageIndex,2);
  page.swipe({direction:'up'});assert.equal(page.pageIndex,2);
  page.swipe({direction:'down'});assert.equal(page.swipeText,'Swipe 5 / down');
  page.swipe({direction:'invalid'});page.swipe();assert.equal(page.swipes,5);
  page.prev();page.prev();assert.equal(page.pageText,'Page 1 / 3');
  page.next();assert.equal(page.pageText,'Page 2 / 3');
  page.changed({value:50});page.changed({value:'60'});page.changed({value:NaN});page.changed({value:101});page.changed();
  assert.equal(page.changes,0);
  page.changed({value:60});assert.equal(page.valueText,'Slider: 60 / events 1');
  page.focus();page.focus();assert.equal(JSON.stringify(calls),'[true]');
  assert.equal(page.focusText,'Crown: requested');
  page.changed({value:75});page.changed({value:25});assert.equal(page.valueText,'Slider: 25 / events 3');
  page.release();page.release();assert.equal(JSON.stringify(calls),'[true,false]');
  page.focus();page.onHide();page.onDestroy();assert.equal(JSON.stringify(calls),'[true,false,true,false]');
  page.focus();page.onDestroy();assert.equal(JSON.stringify(calls),'[true,false,true,false,true,false]');
  page.$refs={knob:{}};page.focus();assert.equal(page.focusText,'Crown API missing');
  page.focusFailed=false;page.$refs={knob:{rotation(){throw Error('native');}}};page.focus();
  assert.equal(page.focusText,'Crown focus failed');
  page.focusFailed=false;page.$refs={knob:{rotation(o){if(!o.focus)throw Error('native');}}};page.focus();page.release();
  assert.equal(page.focusText,'Release failed / exit');assert.equal(page.focused,false);assert.equal(page.focusFailed,true);
  if(page.render)checkView(page);
  console.log('PASS: swipe directions, bounded page counter, touch fallback, slider values, explicit focus/release, lifecycle and failures.');
}
function checkView(page) {
  const view=page.render(page);
  assert.equal(view.tag,'div');
  function event(node,name,method){
    const props=node.props||{};
    const events=props.onBubbleEvents||{};
    const handler=events[name]||(props.on||{})[name];
    assert(typeof handler==='function'||handler===method,'Missing packed '+name+': '+method+' keys '+Object.keys(props));
    assert.equal(typeof page[method],'function');
  }
  event(view,'swipe','swipe');
  function nodes(node){return [node].concat((node.children||[]).flatMap(nodes));}
  function valueOf(v){return typeof v==='function'?v():v;}
  const all=nodes(view), sliders=all.filter(n=>n.tag==='slider');
  assert.equal(sliders.length,1);
  event(sliders[0],'change','changed');
  const labels=all.map(n=>valueOf(n.props&&n.props.attrs&&n.props.attrs.value));
  for(const label of [page.title,page.pageText,page.swipeText,page.focusText,page.valueText])assert(labels.includes(label),'Missing packed value: '+label);
  for(const [label,method] of [['Prev','prev'],['Next','next'],['Focus','focus'],['Release','release']]){
    const node=all.find(n=>n.tag==='text'&&valueOf(n.props&&n.props.attrs&&n.props.attrs.value)===label);
    assert(node,'Missing control: '+label);event(node,'click',method);
  }
}
if(process.argv[2]==='--source') {
  const root=__dirname+'/entry/src/main/js/MainAbility/pages/index/index';
  const source=fs.readFileSync(root+'.js','utf8');
  assert(!source.includes('import '),'No native module imports for gesture probe');
  const transformed=source.replace('export default {','({').replace(/};\s*$/,'})');
  const page=vm.runInContext(transformed,context,{filename:root+'.js',timeout:1000});
  const hml=fs.readFileSync(root+'.hml','utf8');
  assert(hml.includes('class="container" onswipe="swipe"'));
  assert(hml.includes('ref="knob" min="0" max="100" value="50" onchange="changed"'));
  for(const handler of ['prev','next','focus','release'])assert(hml.includes('onclick="'+handler+'"'));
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
console.log('PASS: packed gesture and slider bindings and labels.');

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
