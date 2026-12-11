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

// Mock verifies input and vibration request boundaries, not physical haptics.
function ViewModel(options) { Object.assign(this,options); }
let clock=0, pending, calls=0, throws=false;
const context=vm.createContext({
  ViewModel,
  Date:{now:()=>++clock},
  _c:(tag,props,children)=>({tag,props,children:(children||[]).filter(Boolean)}),
  requireNative:name=>{
    assert.equal(name,'system.vibrator');
    return {vibrate(op){assert(!pending);calls++;if(throws)throw Error('native');pending=op;}};
  }
});
function checkProbe(page) {
  Object.assign(page,page.data);
  assert.equal(page.title,'P0 Input');
  assert.equal(calls,0);
  page.k0();page.k0();assert.equal(page.entry,'0');
  page.k1();page.k2();page.k3();page.k4();assert.equal(page.entry,'123');
  page.point();page.point();page.confirm();assert.equal(page.result,'Incomplete number');
  page.k4();page.k5();page.k6();assert.equal(page.entry,'123.45');
  page.confirm();assert.equal(page.result,'OK: 123.45');
  page.back();assert.equal(page.entry,'123.4');assert.equal(page.result,'Not confirmed');
  for(let i=0;i<8;i++)page.back();assert.equal(page.entry,'0');
  page.point();page.k0();page.k5();page.confirm();assert.equal(page.result,'OK: 0.05');
  assert.equal(calls,0);
  page.short();page.long();assert.equal(calls,1);assert.equal(pending.mode,'short');
  const first=pending;first.success();assert.equal(page.busy,true);
  pending=undefined;first.complete();assert.equal(page.status,'short OK #1');
  page.long();assert.equal(calls,1);
  clock+=1600;page.long();assert.equal(pending.mode,'long');
  const second=pending;first.complete();assert.equal(page.busy,true);
  second.fail('denied',201);second.success();pending=undefined;second.complete();
  assert.equal(page.status,'long FAIL 201 #2');
  clock+=1600;page.short();const third=pending;pending=undefined;third.complete();
  assert.equal(page.status,'short UNKNOWN #3');
  clock+=1600;page.short();const fourth=pending;pending=undefined;fourth.success();fourth.complete();
  clock+=1600;page.long();assert.equal(calls,4);
  Object.assign(page,page.data);page.short();const late=pending;pending=undefined;
  page.onHide();late.success();late.complete();assert.equal(page.status,'Cancelled / reopen');
  page.long();assert.equal(calls,5);
  Object.assign(page,page.data);throws=true;page.short();assert.equal(page.status,'short THROW');assert.equal(page.stopped,true);
  throws=false;
  if(page.render)checkView(page);
  console.log('PASS: bounded decimal keypad, confirmation, vibration modes, callback/cooldown/cap, cancellation and throw.');
}
function checkView(page) {
  const view=page.render(page);
  assert.equal(view.tag,'div');
  function nodes(node){return [node].concat((node.children||[]).flatMap(nodes));}
  function valueOf(v){return typeof v==='function'?v():v;}
  const all=nodes(view);
  const labels=all.map(n=>valueOf(n.props&&n.props.attrs&&n.props.attrs.value));
  for(const label of [page.title,page.entry,page.result,page.status])assert(labels.includes(label),'Missing packed value: '+label);
  for(const [label,method] of [["0","k0"],["1","k1"],["2","k2"],["3","k3"],["4","k4"],["5","k5"],["6","k6"],["7","k7"],["8","k8"],["9","k9"],[".","point"],["Del","back"],["OK","confirm"],["Short","short"],["Long","long"]]){
    const node=all.find(n=>n.tag==='text'&&valueOf(n.props&&n.props.attrs&&n.props.attrs.value)===label&&n.props.onBubbleEvents&&n.props.onBubbleEvents.click);
    assert(node,'Missing control: '+label);
    const handler=node.props.onBubbleEvents.click;
    assert(typeof handler==='function'||handler===method,'Missing binding: '+method);
    assert.equal(typeof page[method],'function');
  }
}
if(process.argv[2]==='--source') {
  const root=__dirname+'/entry/src/main/js/MainAbility/pages/index/index';
  const source=fs.readFileSync(root+'.js','utf8');
  assert(source.includes("import vibrator from '@system.vibrator';"));
  const transformed=source.replace("import vibrator from '@system.vibrator';","var vibrator = requireNative('system.vibrator');").replace('export default {','({').replace(/};\s*$/,'})');
  const page=vm.runInContext(transformed,context,{filename:root+'.js',timeout:1000});
  const hml=fs.readFileSync(root+'.hml','utf8');
  for(const [label,method] of [["0","k0"],["1","k1"],["2","k2"],["3","k3"],["4","k4"],["5","k5"],["6","k6"],["7","k7"],["8","k8"],["9","k9"],[".","point"],["Del","back"],["OK","confirm"],["Short","short"],["Long","long"]])assert(hml.includes('onclick="'+method+'">'+label+'</text>'));
  const config=JSON.parse(fs.readFileSync(__dirname+'/entry/src/main/config.json','utf8'));
  assert(config.module.reqPermissions.some(p=>p.name==='ohos.permission.VIBRATE'));
  checkProbe(page);
  process.exit(0);
}

const { bundle, files } = readBin(process.argv[2]);
const config = JSON.parse(files.get('config.json').toString('utf8'));
assert.equal(config.app.bundleName, bundle);
assert.equal(config.app.version.code, 5);
assert.equal(config.app.version.name, '0.1.4');
const moduleConfig = config.module;
assert(moduleConfig.reqPermissions.some(p=>p.name==='ohos.permission.VIBRATE'));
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
console.log('PASS: packed keypad and vibration bindings, labels and permission.');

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
