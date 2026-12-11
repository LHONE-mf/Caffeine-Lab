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
  _c:(tag,props,children)=>({tag,props,children:(children||[]).filter(Boolean)})
});
function checkProbe(page) {
  Object.assign(page,page.data);
  assert.equal(page.title,'P0 Canvas 5');
  let paths=[],path,clears=0,contexts=0;
  const ctx={
    fillRect(x,y,w,h){assert.equal(JSON.stringify([x,y,w,h]),'[0,0,256,160]');assert.equal(this.fillStyle,'#000000');clears++;paths=[];},
    beginPath(){path=[];},
    moveTo(x,y){path.push(['M',x,y]);},
    lineTo(x,y){path.push(['L',x,y]);},
    stroke(){paths.push({color:this.strokeStyle,points:path});}
  };
  page.$refs={plot:{getContext(type){contexts++;assert.equal(type,'2d');return ctx;}}};
  page.load128();page.prev();page.range();assert.equal(clears,0);
  function geometry(count,cursor) {
    assert.equal(paths.length,cursor===128?6:7);
    assert.equal(JSON.stringify(paths[1].points),JSON.stringify([['M',128,8],['L',128,152]]));
    for(let i=2;i<6;i++) assert.equal(paths[i].points.length,count/2);
    const jumps=paths[2].points;
    for(const [x,y] of [[38,152],[38,80],[88,105],[88,32]]) assert(jumps.some(p=>p[1]===x&&p[2]===y),'Missing exact jump endpoint');
    for(let i=4;i<6;i++) {
      const dash=paths[i].points;
      assert.equal(dash.filter(p=>p[0]==='M').length,10);
      for(let j=1;j<dash.length;j++) if(dash[j][0]==='M') assert.equal(dash[j][1]-dash[j-1][1],4);
    }
    if(cursor!==128) assert.equal(JSON.stringify(paths[6].points),JSON.stringify([['M',cursor,8],['L',cursor,152]]));
    for(const p of paths) for(const [,x,y] of p.points) assert(Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<=256&&y>=0&&y<=160);
  }
  // Pre-draw taps and suppressed requests may not acquire a native context.
  page.tap({globalX:140,globalY:200,offsetX:30,offsetY:70});
  assert.equal(page.events,'Tap 1 G140,200');
  assert.equal(page.coords,'Local 35 / target 35');
  page.tap({globalX:240});
  assert.equal(page.taps,1);
  clock+=300;
  page.tap({localX:38,localY:80});
  assert.equal(page.coords,'Outside / no globalX');
  assert.equal(contexts,0);
  assert.equal(page.cursor,128);
  page.load64();assert.equal(page.status,'64x2 #1 JS 1ms');geometry(64,128);
  assert.equal(page.detail,'0min R94 M85');
  page.load128();page.prev();page.range();assert.equal(page.showRange,false);
  assert.equal(contexts,1);assert.equal(page.count,64);assert.equal(page.cursor,128);
  clock+=300;page.load128();geometry(128,128);
  clock+=300;page.prev();geometry(128,108);
  clock+=300;page.next();geometry(128,128);
  clock+=300;page.tap({globalX:100,globalY:200,localX:38,localY:80});
  assert.equal(page.cursor,128);assert.equal(contexts,4);
  clock+=300;page.tap({globalX:134,globalY:193});
  geometry(128,29);assert.equal(page.coords,'Local 29 / target 29');
  page.tap({globalX:337});assert.equal(page.cursor,29);assert.equal(contexts,5);
  clock+=300;page.tap({globalX:231,globalY:153});
  geometry(128,126);assert.equal(page.detail,'-6min R95 M84');
  clock+=300;page.tap({globalX:337,globalY:168});
  geometry(128,232);assert.equal(page.detail,'312min R47 M42');
  clock+=300;page.tap({globalX:337});assert.equal(contexts,7);
  clock+=300;page.tap({globalX:105});
  geometry(128,8);assert.equal(page.detail,'-360min R0 M0');
  clock+=300;page.tap({globalX:361});
  geometry(128,248);assert.equal(page.detail,'360min R40 M35');
  clock+=300;page.tap({globalX:362});assert.equal(page.cursor,248);assert.equal(contexts,9);
  clock+=300;page.select(0);assert.equal(page.cursor,8);assert.equal(page.detail,'-360min R0 M0');
  clock+=300;page.select(300);assert.equal(page.cursor,248);assert.equal(page.detail,'360min R40 M35');
  clock+=300;page.now();geometry(128,128);
  // Range toggles only on successful frames; no extra M bounds.
  function rangeGeometry(count) {
    assert.equal(page.showRange,true);
    assert.equal(paths.length,10);
    const colors=['#eddf85','#eddf85','#9abf85','#9abf85','#ffac50','#61c9ff','#ffac50','#61c9ff'];
    for(let i=0;i<8;i++){
      assert.equal(paths[i+2].color,colors[i]);
      assert.equal(paths[i+2].points.length,count/2);
    }
    for(const [x,y] of [[38,152],[38,66],[88,96],[88,8]]) assert(paths[2].points.some(p=>p[1]===x&&p[2]===y));
    for(const [x,y] of [[38,152],[38,94],[88,114],[88,56]]) assert(paths[4].points.some(p=>p[1]===x&&p[2]===y));
    for(const [upper,lower,central] of [[2,4,6],[3,5,8]]){
      for(let i=0;i<paths[central].points.length;i++){
        const a=paths[upper].points[i],b=paths[lower].points[i],c=paths[central].points[i];
        assert.equal(a[0],c[0]);assert.equal(b[0],c[0]);
        assert.equal(a[1],c[1]);assert.equal(b[1],c[1]);
        assert(a[2]<=c[2]&&b[2]>=c[2]);
      }
    }
    for(const i of [3,5]) assert.equal(paths[i].points.filter(p=>p[0]==='M').length,10);
    for(const p of paths)for(const [,x,y] of p.points)assert(Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<=256&&y>=0&&y<=160);
    assert.equal(page.detail,'0min R94 M85');
  }
  page.range();assert.equal(page.showRange,false);
  clock+=300;page.range();rangeGeometry(128);
  assert.equal(page.status,'128x4 #13 JS 1ms');
  page.range();assert.equal(page.showRange,true);
  clock+=300;page.load64();rangeGeometry(64);
  clock+=300;page.range();assert.equal(page.showRange,false);geometry(64,128);
  // No delayed work is scheduled; dropped requests do not mutate selection.
  for(let i=0;i<50;i++)page.load64();
  assert.equal(clears,15);
  for(let i=0;i<50;i++){clock+=300;page.load64();}
  assert.equal(clears,20);assert.equal(page.frames,20);assert.equal(contexts,20);
  for(let i=0;i<50;i++){clock+=300;page.tap({});}
  assert.equal(page.taps,20);assert.equal(contexts,20);
  if(page.render)checkView(page);
  page.frames=0;page.$refs={plot:{getContext(){return {};}}};
  page.load64();assert.equal(page.status,'Canvas API missing');assert.equal(page.failed,true);assert.equal(page.busy,false);
  page.failed=false;page.$refs={plot:{getContext(){throw Error('native unavailable');}}};
  page.load64();assert.equal(page.status,'Canvas draw failed');assert.equal(page.busy,false);
  console.log('PASS: 64/128 two/four-series geometry, ordered R bounds, globalX selection, 250ms gates and 20-frame cap.');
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
  for(const [label,method] of [['64','load64'],['128','load128'],['Range','range'],['Prev','prev'],['Now','now'],['Next','next']]) {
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
  for(const handler of ['load64','load128','range','prev','now','next']) assert(hml.includes('onclick="'+handler+'"'));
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
