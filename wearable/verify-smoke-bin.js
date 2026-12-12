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

// Mock verifies keypad behavior, not physical input.
function ViewModel(options) { Object.assign(this,options); }
const context=vm.createContext({
  ViewModel,
  _c:(tag,props,children)=>({tag,props,children:(children||[]).filter(Boolean)})
});
function checkProbe(page) {
  Object.assign(page,page.data);
  assert.equal(page.title,'P0 Input 3');
  page.k0();page.k0();assert.equal(page.entry,'0');
  page.k1();page.k2();page.k3();page.k4();assert.equal(page.entry,'123');
  page.point();page.point();page.confirm();assert.equal(page.result,'Incomplete number');
  page.k4();page.k5();page.k6();assert.equal(page.entry,'123.45');
  page.confirm();assert.equal(page.result,'OK: 123.45');
  page.back();assert.equal(page.entry,'123.4');assert.equal(page.result,'Not confirmed');
  page.confirm();assert.equal(page.result,'OK: 123.4');
  for(let i=0;i<8;i++)page.back();assert.equal(page.entry,'0');
  page.point();page.k0();page.k5();page.confirm();assert.equal(page.result,'OK: 0.05');
  page.clear();assert.equal(page.entry,'0');assert.equal(page.result,'Not confirmed');
  page.k9();page.k9();page.k9();page.point();page.k9();page.k9();page.confirm();assert.equal(page.result,'OK: 999.99');
  // Compare with the original validator in Node only; the device page uses no regex.
  const before=page.entry;
  const cases=['','0','000','999','1000','0.0','01.02','999.99','1.','1.234','.1','1..2','-1','+1','1e2',' 1','1 ','1\n','1\r','１','NaN','Infinity'];
  for(let n=0;n<=999;n++){
    cases.push(String(n),n+'.',n+'.0',n+'.01',n+'.001');
  }
  for(const entry of cases){
    page.entry=entry;page.confirm();
    const expected=/^\d{1,3}(\.\d{1,2})?$/.test(entry) && entry.indexOf('\n')<0 && entry.indexOf('\r')<0;
    assert.equal(page.result,expected?'OK: '+Number(entry):'Incomplete number','Input '+JSON.stringify(entry));
  }
  page.entry=before;page.confirm();
  if(page.render)checkView(page);
  console.log('PASS: bounded decimal keypad, confirmation, deletion and clear.');
}
function checkView(page) {
  const view=page.render(page);
  assert.equal(view.tag,'div');
  function nodes(node){return [node].concat((node.children||[]).flatMap(nodes));}
  function valueOf(v){return typeof v==='function'?v():v;}
  const all=nodes(view);
  const labels=all.map(n=>valueOf(n.props&&n.props.attrs&&n.props.attrs.value));
  for(const label of [page.title,page.entry,page.result,page.status])assert(labels.includes(label),'Missing packed value: '+label);
  for(const [label,method] of [["0","k0"],["1","k1"],["2","k2"],["3","k3"],["4","k4"],["5","k5"],["6","k6"],["7","k7"],["8","k8"],["9","k9"],[".","point"],["Del","back"],["OK","confirm"],["Clear","clear"]]){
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
  assert(!source.includes('import '),'Keypad must not import native modules');
  assert(!source.includes('RegExp') && !source.includes('.test('),'Keep device keypad regex-free');
  const transformed=source.replace('export default {','({').replace(/};\s*$/,'})');
  const page=vm.runInContext(transformed,context,{filename:root+'.js',timeout:1000});
  const hml=fs.readFileSync(root+'.hml','utf8');
  for(const [label,method] of [["0","k0"],["1","k1"],["2","k2"],["3","k3"],["4","k4"],["5","k5"],["6","k6"],["7","k7"],["8","k8"],["9","k9"],[".","point"],["Del","back"],["OK","confirm"],["Clear","clear"]])assert(hml.includes('onclick="'+method+'">'+label+'</text>'));
  const config=JSON.parse(fs.readFileSync(__dirname+'/entry/src/main/config.json','utf8'));
  assert(!config.module.reqPermissions && config.module.abilities.every(a=>!a.permissions));
  checkProbe(page);
  process.exit(0);
}

const { bundle, files } = readBin(process.argv[2]);
const config = JSON.parse(files.get('config.json').toString('utf8'));
assert.equal(config.app.bundleName, bundle);
assert.equal(config.app.version.code, 5);
assert.equal(config.app.version.name, '0.1.4');
const moduleConfig = config.module;
assert(!moduleConfig.reqPermissions && moduleConfig.abilities.every(a=>!a.permissions));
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
console.log('PASS: packed keypad bindings, labels and permission-free manifest.');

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
