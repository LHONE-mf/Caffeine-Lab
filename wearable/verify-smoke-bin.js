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

// Mock verifies geometry and bounded calls, not native rendering.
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
  assert.equal(page.title,'P0 Canvas');
  assert.equal(page.status,'Press Draw');
  const paths=[];
  let path;
  const ctx={
    beginPath(){ path=[]; },
    moveTo(x,y){ path.push(['M',x,y]); },
    lineTo(x,y){ path.push(['L',x,y]); },
    stroke(){ paths.push({color:this.strokeStyle,points:path}); }
  };
  page.$refs={plot:{getContext(type){assert.equal(type,'2d');return ctx;}}};
  page.left();
  assert.equal(page.detail,'R orange / M blue');
  page.draw();
  assert.equal(page.drawn,true);
  assert.equal(page.status,'Draw JS 1ms');
  assert.equal(paths.length,6);
  assert.equal(ctx.lineWidth,2);
  assert.equal(JSON.stringify(paths[1].points),JSON.stringify([['M',128,8],['L',128,152]]));
  assert.equal(paths[2].color,'#ffac50');
  assert.equal(JSON.stringify(paths[2].points),JSON.stringify([['M',8,152],['L',38,152],['L',38,80],['L',88,105],['L',88,32],['L',128,58]]));
  assert.equal(paths[3].color,'#61c9ff');
  assert(paths[3].points.every((p,i,a)=>i===0||p[1]>a[i-1][1]));
  for(let i=4;i<6;i++) {
    const p=paths[i].points;
    assert.equal(p.length,20);
    assert.equal(p[0][1],128);
    assert.equal(p[0][2],i===4?58:67);
    for(let j=0;j<p.length;j+=2) {
      assert.equal(p[j][0],'M');
      assert.equal(p[j+1][0],'L');
      assert.equal(p[j+1][1]-p[j][1],8);
      if(j>0) assert.equal(p[j][1]-p[j-1][1],4);
    }
  }
  for(const p of paths) for(const [,x,y] of p.points) {
    assert(Number.isInteger(x)&&x>=0&&x<=256);
    assert(Number.isInteger(y)&&y>=0&&y<=160);
  }
  page.draw();
  assert.equal(paths.length,6,'Only one native drawing attempt per page');
  page.tap();
  assert.equal(page.events,'Tap 1 / no arg');
  page.tap({});
  assert.equal(page.events,'Tap 2 / object');
  page.left(); assert.equal(page.detail,'-6h R0 M0');
  page.now(); assert.equal(page.detail,'0h R94 M85');
  page.right(); assert.equal(page.detail,'+6h R40 M35');
  if(page.render) checkView(page);
  page.attempted=false;page.drawn=false;page.$refs={plot:{getContext(){return {};}}};
  page.draw();assert.equal(page.status,'Canvas API missing');assert.equal(page.drawn,false);
  page.attempted=false;page.$refs={plot:{getContext(){throw Error('native unavailable');}}};
  page.draw();assert.equal(page.status,'Canvas draw failed');
  console.log('PASS: bounded canvas geometry, jumps, dashes, one-shot drawing, tap diagnostics, selection and failure paths.');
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
  for(const label of [page.title,page.status,page.events,page.detail]) assert(labels.includes(label),'Missing packed value: '+label);
  for(const [label,method] of [['Draw','draw'],['-6h','left'],['Now','now'],['+6h','right']]) {
    const node=all.find(n=>n.tag==='text'&&valueOf(n.props&&n.props.attrs&&n.props.attrs.value)===label);
    assert(node,'Missing control: '+label);
    checkClick(node,method);
  }
}
if(process.argv[2]==='--source') {
  const root=__dirname+'/entry/src/main/js/MainAbility/pages/index/index';
  const source=fs.readFileSync(root+'.js','utf8');
  assert(!source.includes('import '),'Chart probe must not use a native storage module');
  const transformed=source.replace('export default {','({').replace(/};\s*$/,'})');
  const page=vm.runInContext(transformed,context,{filename:root+'.js',timeout:1000});
  const hml=fs.readFileSync(root+'.hml','utf8');
  assert(hml.includes('<canvas ref="plot" class="plot" onclick="tap">'));
  for(const handler of ['draw','left','now','right']) assert(hml.includes('onclick="'+handler+'"'));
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
