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

// Deterministic native mocks; no device timing or persistence guarantee.
function ViewModel(options) { Object.assign(this,options); }
let clock=0, pending, timer, timerSeq=0, inside=false, calls=0;
const uri='internal://app/p0_combined_graph.json';
const a='{"version":1,"scale":60}', b='{"version":2,"scale":100}';
let disk;
function enqueue(method,op) {
  assert(!inside && !pending && !timer,'Native I/O overlap');
  assert.equal(op.uri,uri);
  calls++;
  pending={method,op};
}
const context=vm.createContext({
  ViewModel,
  Date:{now:()=>++clock},
  _c:(tag,props,children)=>({tag,props,children:(children||[]).filter(Boolean)}),
  requireNative:name=>{
    assert.equal(name,'system.file');
    return {writeText:op=>enqueue('write',op),readText:op=>enqueue('read',op)};
  },
  setTimeout:(fn,delay)=>{assert(!timer);assert(delay===100||delay===250);timer={fn,delay,id:++timerSeq};return timer.id;},
  clearTimeout:id=>{if(timer&&timer.id===id)timer=undefined;}
});
function checkProbe(page) {
  let paths=[],path,clears=0;
  const ctx={
    fillRect(x,y,w,h){assert.equal(JSON.stringify([x,y,w,h]),'[0,0,256,160]');clears++;paths=[];},
    beginPath(){path=[];},
    moveTo(x,y){path.push(['M',x,y]);},
    lineTo(x,y){path.push(['L',x,y]);},
    stroke(){paths.push({color:this.strokeStyle,points:path});}
  };
  function reopen(){
    assert(!pending&&!timer);
    Object.assign(page,page.data);
    page.$refs={plot:{getContext(type){assert(!inside&&!pending&&!timer,'Canvas overlapped I/O');assert.equal(type,'2d');return ctx;}}};
    assert.equal(page.title,'P0 Combined');
  }
  function ignored(){
    const n=calls,c=clears;
    page.saveA();page.saveB();page.load();page.prev();page.tap({globalX:140});
    assert.equal(calls,n);assert.equal(clears,c);
  }
  function respond(method,custom){
    assert(pending);assert.equal(pending.method,method);
    const op=pending.op;pending=undefined;
    const c=clears,n=calls;
    inside=true;clock+=7;
    if(custom)custom(op);
    else if(method==='write'){assert.equal(op.append,false);assert(op.text===a||op.text===b);disk=op.text;op.success();}
    else {assert.equal(op.position,0);assert.equal(op.length,128);op.success({text:disk});}
    inside=false;
    assert.equal(clears,c);assert.equal(calls,n);
    return op;
  }
  function fire(delay){
    assert(timer);assert.equal(timer.delay,delay);
    const fn=timer.fn;timer=undefined;clock+=delay;fn();
  }
  function geometry(scale){
    assert.equal(page.scale,scale);assert.equal(paths.length,10);
    for(let i=2;i<10;i++)assert.equal(paths[i].points.length,64);
    for(const [u,l,c] of [[2,4,6],[3,5,8]])for(let i=0;i<64;i++){
      assert(paths[u].points[i][2]<=paths[c].points[i][2]);
      assert(paths[l].points[i][2]>=paths[c].points[i][2]);
    }
    for(const p of paths)for(const [,x,y] of p.points)assert(x>=0&&x<=256&&y>=0&&y<=160);
    assert.equal(page.detail,scale===60?'0min R56 M51':'0min R94 M85');
  }
  reopen();assert.equal(calls,0);assert.equal(clears,0);
  page.saveA();ignored();const old=respond('write');ignored();
  old.success();fire(100);ignored();respond('read');ignored();
  assert.equal(page.scale,0);fire(250);geometry(60);assert.equal(clears,1);
  assert.equal(page.coords,'File A / 60%');
  page.saveB();assert(!pending);clock+=300;
  page.saveB();respond('write');fire(100);respond('read');fire(250);geometry(100);
  assert.equal(clears,2);
  page.onHide();reopen();page.load();respond('read');fire(250);geometry(100);
  assert.equal(clears,3);
  clock+=300;page.tap({globalX:317,globalY:221});
  assert.equal(page.cursor,212);assert.equal(page.detail,'252min R56 M50');assert.equal(clears,4);
  clock+=300;page.saveA();respond('write');fire(100);
  respond('read',op=>op.success({text:b}));assert.equal(page.events,'Read MISMATCH');ignored();
  assert.equal(clears,4);assert.equal(page.scale,100);
  reopen();page.saveB();respond('write',op=>op.fail('IO',300));assert.equal(page.events,'Write FAIL 300');ignored();
  reopen();page.load();respond('read',op=>op.fail('Missing',301));assert.equal(page.events,'Read FAIL 301');ignored();
  reopen();page.saveA();respond('write');const stale=timer.fn;page.onHide();stale();assert(!pending&&!timer);ignored();
  reopen();page.load();const late=pending.op;page.onDestroy();pending=undefined;late.success({text:a});assert(!timer);ignored();
  reopen();page.load();respond('read',op=>op.success({text:a}));const lateDraw=timer.fn;page.onHide();lateDraw();assert.equal(clears,4);ignored();
  reopen();page.load();respond('read',op=>op.success({text:b}));fire(250);
  clock+=300;page.frames=20;ignored();
  if(page.render)checkView(page);
  console.log('PASS: verified A/B file-to-Canvas flow, 100/250ms separation, single flight, exact mismatch/error stops, lifecycle cancellation, cursor and limits.');
}
function checkView(page) {
  const view=page.render(page);
  assert.equal(view.tag,'div');
  function nodes(node) {return [node].concat((node.children||[]).flatMap(nodes));}
  function valueOf(value) {return typeof value==='function'?value():value;}
  const all=nodes(view);
  const canvases=all.filter(node=>node.tag==='canvas');
  assert.equal(canvases.length,1);
  function checkClick(node,method) {
    const events=node.props.onBubbleEvents;
    const click=events&&events.click;
    assert(typeof click==='function'||click===method,'Missing packed click: '+method);
    assert.equal(typeof page[method],'function');
  }
  checkClick(canvases[0],'tap');
  const labels=all.map(node=>valueOf(node.props&&node.props.attrs&&node.props.attrs.value));
  for(const label of [page.title,page.status,page.events,page.coords,page.detail]) assert(labels.includes(label),'Missing packed value: '+label);
  for(const [label,method] of [['Save A','saveA'],['Save B','saveB'],['Load','load'],['Prev','prev'],['Now','now'],['Next','next']]) {
    const node=all.find(n=>n.tag==='text'&&valueOf(n.props&&n.props.attrs&&n.props.attrs.value)===label);
    assert(node,'Missing control: '+label);
    checkClick(node,method);
  }
}
if(process.argv[2]==='--source') {
  const root=__dirname+'/entry/src/main/js/MainAbility/pages/index/index';
  const source=fs.readFileSync(root+'.js','utf8');
  assert(source.includes("import file from '@system.file';"));
  const transformed=source.replace("import file from '@system.file';","var file = requireNative('system.file');").replace('export default {','({').replace(/};\s*$/,'})');
  const page=vm.runInContext(transformed,context,{filename:root+'.js',timeout:1000});
  const hml=fs.readFileSync(root+'.hml','utf8');
  assert(hml.includes('<canvas ref="plot" class="plot" onclick="tap">'));
  for(const handler of ['saveA','saveB','load','prev','now','next']) assert(hml.includes('onclick="'+handler+'"'));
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
console.log('PASS: packed canvas render bindings and labels.');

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
