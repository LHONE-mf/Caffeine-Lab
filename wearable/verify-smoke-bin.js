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

// Host-side deterministic mocks, no native capability or full-render latency claims.
function ViewModel(options) { Object.assign(this,options); }
let clock=Date.UTC(2026,11,12,20,31,0), pending, routes=[], routeError=false, step=1;
function FakeDate(value){return new Date(value);}
FakeDate.now=()=>{const t=clock;clock+=step;return t;};
const context=vm.createContext({
  ViewModel, Date:FakeDate,
  _c:(tag,props,children)=>({tag,props,children:(children||[]).filter(Boolean)}),
  requireNative:name=>{
    if(name==='system.device')return {getInfo(op){assert(!pending);pending=op;}};
    if(name==='system.router')return {replace(op){if(routeError)throw Error('test route error');routes.push(op);}};
    throw Error('Unexpected native module '+name);
  }
});
function checkView(page,controls,fields){
  if(!page.render)return;
  const view=page.render(page);
  assert.equal(view.tag,'div');
  assert(view.props.onBubbleEvents&&view.props.onBubbleEvents.swipe,'Missing swipe binding');
  function nodes(node){return [node].concat((node.children||[]).flatMap(nodes));}
  function valueOf(v){return typeof v==='function'?v():v;}
  const all=nodes(view), labels=all.map(n=>valueOf(n.props&&n.props.attrs&&n.props.attrs.value));
  for(const name of fields)assert(labels.includes(page[name]),'Missing value '+name);
  for(const [label,method] of controls){
    const node=all.find(n=>n.tag==='text'&&valueOf(n.props&&n.props.attrs&&n.props.attrs.value)===label);
    assert(node&&node.props.onBubbleEvents&&node.props.onBubbleEvents.click,'Missing '+label);
    assert.equal(typeof page[method],'function');
  }
}
function checkHome(page){
  Object.assign(page,page.data);
  assert.equal(page.title,'P0 System');
  page.info();page.bench();assert(!pending);assert.equal(routes.length,0);
  page.onShow();page.clock();
  assert(page.localText.startsWith('L 2026-12-12'));
  assert.equal(page.utcText,'U 2026-12-12 20:31:00');
  assert(page.zoneText.startsWith('UTC offset '));
  page.info();page.info();page.bench();assert.equal(routes.length,0);
  const old=pending;pending=undefined;
  old.success({language:'ru',region:'RU',windowWidth:466,windowHeight:466,screenShape:'circle',apiVersion:23,screenDensity:2});
  assert.equal(page.localeText,'Locale ru/RU');assert.equal(page.screenText,'466x466 circle');assert.equal(page.apiText,'API 23 density 2');
  old.fail('late',300);assert(page.status.startsWith('Info JS '));
  page.info();const late=pending;pending=undefined;page.onHide();late.success({language:'bad'});
  assert.equal(page.status,'Info cancelled');page.onShow();
  page.info();const fail=pending;pending=undefined;fail.fail('fail',300);assert.equal(page.status,'Info FAIL 300');
  page.info();const empty=pending;pending=undefined;empty.success({});assert.equal(page.localeText,'Locale ?/?');
  page.swipe({direction:'up'});assert.equal(routes.length,0);
  routeError=true;page.bench();assert(page.status.includes('test route error'));assert(!page.navigating);assert.equal(routes.length,0);routeError=false;
  page.swipe({direction:'left'});page.bench();assert.equal(routes.length,1);
  assert.equal(routes[0].uri,'pages/bench/bench');assert(typeof routes[0].params.sentAt==='number');
  page.onHide();page.onShow();page.bench();assert.equal(routes.length,2);
  checkView(page,[['Clock','clock'],['Info','info'],['Bench','bench']],['title','localText','utcText','zoneText','localeText','screenText','apiText','status']);
}
function checkBench(page){
  Object.assign(page,page.data);
  assert.equal(page.title,'P0 Bench');
  page.onInit();page.onShow();assert.equal(page.routeText,'Route stamp missing');
  page.sentAt=clock-50;page.onShow();assert.equal(page.routeText,'Replace-to-show 50ms');
  page.run();assert.equal(page.n,1);page.run();assert.equal(page.n,1);
  const expected=Math.round(((1-Math.exp(-2))/(1-Math.exp(-1/64))+(1-Math.exp(-1))/(1-Math.exp(-1/128)))*1000)/1000;
  assert.equal(page.result,'Sum '+expected+' log2 OK');
  for(let i=2;i<=20;i++){clock+=300;step=i;page.run();assert.equal(page.n,i);}
  assert.equal(page.stats,'Med 10.5 / p95 19ms');
  assert.equal(page.status,'20/20 min 1 max 20ms');
  clock+=300;page.run();assert.equal(page.n,20);
  page.swipe({direction:'left'});assert.equal(routes.length,2);
  routeError=true;page.back();assert(page.status.includes('test route error'));assert(!page.leaving);routeError=false;
  page.swipe({direction:'right'});page.back();assert.equal(routes.length,3);assert.equal(routes[2].uri,'pages/index/index');
  checkView(page,[['Run','run'],['Back','back']],['title','routeText','status','stats','result']);
  page.onInit();page.sentAt=clock+100;page.onShow();assert.equal(page.routeText,'Route stamp invalid');
  step=-1;page.run();assert.equal(page.status,'Math / clock FAIL');assert.equal(page.n,0);assert(page.stopped);
  step=1;
  console.log('PASS: device info guards, local/UTC clock, route stamp, real route bindings, 20 bounded synthetic samples and median/p95.');
}
function checkConfig(config){
  assert(!config.module.reqPermissions&&config.module.abilities.every(a=>!a.permissions));
  assert.equal(JSON.stringify(config.module.js[0].pages),JSON.stringify(['pages/index/index','pages/bench/bench']));
}
if(process.argv[2]==='--source') {
  const root=__dirname+'/entry/src/main/js/MainAbility/pages/';
  function readPage(path,imports,controls){
    const source=fs.readFileSync(root+path+'.js','utf8');
    assert(!source.includes('RegExp')&&!source.includes('.test('),'Keep wearable runtime regex-free');
    let transformed=source;
    for(const name of imports)transformed=transformed.replace("import "+name+" from '@system."+name+"';","var "+name+" = requireNative('system."+name+"');");
    assert(!transformed.includes('import '));
    transformed=transformed.replace('export default {','({').replace(/};\s*$/,'})');
    const page=vm.runInContext(transformed,context,{filename:path,timeout:1000});
    const hml=fs.readFileSync(root+path+'.hml','utf8');
    assert(hml.includes('onswipe="swipe"'));
    for(const handler of controls)assert(hml.includes('onclick="'+handler+'"'));
    return page;
  }
  checkConfig(JSON.parse(fs.readFileSync(__dirname+'/entry/src/main/config.json','utf8')));
  checkHome(readPage('index/index',['device','router'],['clock','info','bench']));
  checkBench(readPage('bench/bench',['router'],['run','back']));
  process.exit(0);
}

const { bundle, files } = readBin(process.argv[2]);
const config = JSON.parse(files.get('config.json').toString('utf8'));
assert.equal(config.app.bundleName, bundle);
assert.equal(config.app.version.code, 5);
assert.equal(config.app.version.name, '0.1.4');
const moduleConfig = config.module;
checkConfig(config);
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
const bench = evaluate(root + route.pages[1] + '.js');
for(const item of [page,bench]){
  assert.equal(typeof item.render,'function');
  assert(item.styleSheet&&item.data,'Missing page styles or data');
}
checkHome(page);checkBench(bench);
console.log('PASS: both packed pages, router bindings and permission-free manifest.');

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
