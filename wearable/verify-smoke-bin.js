process.env.TZ='UTC';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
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

const input = process.argv[2];
const { bundle, files } = input.endsWith('.app') ? require('./verify-release.js')(input) : readBin(input);
const config = JSON.parse(files.get('config.json').toString('utf8'));
assert.equal(config.app.bundleName, bundle);
assert.equal(bundle, 'com.lhonemf.caffeinelab');
assert.equal(config.app.version.code, 37);
assert.equal(config.app.version.name, '0.1.36');
assert.equal(config.app.apiVersion.target % 1000, 21);
assert.equal(config.app.apiVersion.compatible % 1000, 18);
const { reqPermissions = [] } = config.module;
assert.deepEqual(reqPermissions, [], 'Unexpected requested permissions');
assert(files.has('/assets/entry/resources.index'), 'Missing resources index');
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
const {targets,compact,checkSize}=require('./compact-lite.cjs');
const scripts=[...files.keys()].filter(name=>name.endsWith('.js')).sort();
assert.deepEqual(scripts,targets);
for (const name of scripts) {
  const packed=files.get(name);
  checkSize(name,packed);
  if (process.argv[3]==='--original') {
    const original=fs.readFileSync(path.join(process.argv[4],path.basename(name)));
    assert(packed.equals(compact(original)), 'SDK payload mismatch: '+name);
    files.set(name,original);
  }
}

function ViewModel(options) {
  assert(options && typeof options === 'object', 'Missing ViewModel options');
  Object.assign(this, options);
}
let scope='cf16_';
const stored = new Map();
let timer,frame;
let native;
let fault;
let writes = 0;
function issue(op) {
  assert(!timer && !native, 'Concurrent file call');
  assert(op.uri.startsWith('internal://app/'+scope));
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
function drain(stopAtHome=false) {
  let n=0;
  while (timer) {
    if (stopAtHome && page.route==='home' && !page.busy) break;
    assert(++n<100);
    const fn = timer;
    timer = null;
    fn();
    assert(native);
    const op = native;
    native = null;
    if (op.text !== undefined) {
      if (fault===true || (fault && op.uri.endsWith('_b.json'))) {
        const mode=fault;
        fault=false;
        if (mode==='VB-DIFF') {
          stored.set(op.uri,op.text.slice(0,-3));
          op.success();
        } else op.fail('quota',302);
      }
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
    if (name==='system.device') return {getInfo:o=>o.success({language:'en'})};
    assert.equal(name,'system.file');
    return {readText:issue,writeText:issue};
  },
  setTimeout(fn,delay) {
    if (delay===250) {
      assert(!native && !timer && !frame);
      frame=fn;
      return 2;
    }
    assert.equal(delay,100);
    assert(!timer && !native);
    timer=fn;
    return 1;
  },
  clearTimeout(id) { if (id===2) frame=null; else timer=null; }
});
function evaluate(path) {
  assert(files.has(path), 'Missing BIN entry: ' + path);
  const model = vm.runInContext(files.get(path).toString('utf8'), context, {
    filename: path, timeout: 1000
  });
  assert(model instanceof ViewModel, path + ' did not return a ViewModel');
  return model;
}
// OpenHarmony JerryScript has Array.indexOf but no Array.includes.
vm.runInContext('delete Array.prototype.includes; Date.now = function () { return 1765368000000; };', context);
const app = evaluate(root + 'app.js');
context.$app=app;
assert.equal(typeof app.journal,'function');
assert.equal(typeof app.onCreate, 'function');
assert.equal(typeof app.onDestroy, 'function');
let page;
function launch(path=root + route.pages[0] + '.js',stopAtHome=false) {
  page = evaluate(path);
  assert.equal(typeof page.render, 'function');
  assert(page.styleSheet && page.data, 'Missing page styles or data');
  Object.assign(page, page.data);
  page.onInit();
  page.onShow();
  drain(stopAtHome);
}
function face() {return page.render(page).children[0].children;}
function panel() {return page.render(page).children[1].children;}
function view() {
  const tree=page.render(page);
  assert.equal(tree.tag,'div');
  assert(tree.props.onBubbleEvents.swipe);
  assert.equal(tree.children.length,2);
  const nodes=panel();
  assert.equal(nodes.length,13);
  assert.equal(nodes[2].tag,'stack');
  assert.equal(nodes[2].children.map(n=>n.tag).join(','),'canvas,div');
  assert.equal(textAt(nodes[3].children[0]),page.summary);
  return nodes[0].children.concat(nodes[1]);
}
function textAt(node) {const v=node.props.attrs.value;return typeof v==='function'?v():v;}
function check(mg,value,limit='',time) {
  const nodes=view();
  assert.equal(page.face,'466px');
  assert.equal(textAt(face()[1]),'≈ '+value+' mg');
  assert.equal(textAt(face()[2]),'Intake today '+mg+limit+' mg ›');
  assert.equal(textAt(nodes[0]),'Today '+mg+limit+' mg');
  assert.equal(textAt(nodes[1]),value+' mg');
  assert.equal(textAt(nodes[2]),page.note);
  if(time) assert.equal(page.b8,'25 mg · '+time);
}
function click(button) {
  assert.ok(textAt(button),'Empty key on '+page.title);
  button.props.onBubbleEvents.click.call(page);
}
function press(k) {
  if (page.face==='466px') {
    const home=face();
    const button={0:home[7].children[0],1:home[7].children[1],7:home[8].children[1],
      10:home[6],12:home[8].children[0]}[k];
    if (button) return click(button);
    press(12);
    assert.equal(page.route,'more');
  }
  const nodes=panel();
  if(page.route==='more' && k>=4 && k<=6) return click(nodes[10].children[k-4]);
  if(page.route==='number') {
    const digit=[1,2,3,4,5,6,7,8,9,15,0,12].indexOf(k);
    if(digit>=0) return click(nodes[5].children[Math.floor(digit/3)].children[digit%3]);
  }
  let slot=page.idList.split(',').indexOf(String(k));
  if(slot<0 && page.pager) {
    click(nodes[11].children[0]);
    slot=page.idList.split(',').indexOf(String(k));
  }
  assert.ok(slot>=0,'Missing '+k+' in '+page.route+' '+page.idList);
  return click(slot<8?nodes[6+Math.floor(slot/2)].children[slot%2]:nodes[12].children[slot-8]);
}
function tap(...keys) {for(const key of keys){press(key);drain();}}
function save(key) {
  press(key);
  assert.equal(page.note,'Saving...');
  drain();
  assert.ok(page.note.startsWith('Saved'),page.note);
}
function at(ms) {
  vm.runInContext('Date.now = function () { return '+ms+'; };',context);
  page.onShow();drain();
}
launch();
assert.equal(writes,0);
assert.equal(page.value,'Setup');
tap(6);
check(0,0);
const { daily, rail, railGap } = page.styleSheet.classSelectors;
assert.equal(daily.height, 50);
assert.equal(railGap.height, 14);
assert.equal(face()[3].tag,'div');
assert.equal(face()[4].children.length,1);
assert.equal(face()[5].tag,'div');
assert.equal(page.styleSheet.classSelectors.hint.height,52);
assert.equal(page.progress,'0px');
const beforeDaily=writes;
click(face()[2]);drain();
assert.equal(page.route,'history');
tap(10);
assert.equal(page.route,'home');
assert.equal(writes,beforeDaily);
assert.equal(page.rail,page.bg);
assert.equal(rail.height, 12);
tap(12);
const dose=page.styleSheet.classSelectors.dose;
assert.equal(dose.width,92);
assert.equal(dose.height,52);
assert.equal(dose.marginLeft+dose.marginRight,26);
assert.equal(page.quick,'60px');
assert.deepEqual([page.navWidth0,page.navWidth1,page.navWidth2],['80px','104px','80px']);
const middle=page.styleSheet.classSelectors.middle;
assert.equal(middle.marginLeft,7);
assert.equal(middle.marginRight,7);
assert.deepEqual(Array.from(panel()[10].children,textAt),['+60','+100','+150']);
press(5);press(5);drain();
check(100,100,'','10:15');
tap(3,1,0,1,0,0,11);
save(5);
page.onDestroy();launch();
const limit=' / 100';
check(100,100,limit,'10:15');
at(1765368600000);
check(100,99,limit,'10:05');
at(1765386000000);
check(100,52,limit,'5:15');
save(7);
at(1765368000000);
save(4);
check(60,60,limit);
save(5);save(6);
check(310,310,limit,'18:25');
save(7);
check(160,160,limit);
fault=true;
tap(6);
assert.equal(page.note,'Retry read');
assert.equal(page.title,'Error');
tap(0);
check(160,160,limit);
at(1765386000000);
check(160,83,limit);
save(7);save(7);
assert.equal(page.b1,'No records');
page.onDestroy();launch();
check(0,0,limit,'0:00');
tap(0,4);
assert.equal(page.title,'Espresso');
tap(1);
assert.equal(page.title,'Filter coffee');
tap(3,1,15,5,11);
assert.equal(page.value,'135 mg');
press(0);press(0);drain();
check(135,135,limit);
tap(0,4,1);
save(4);
page.onDestroy();launch();
tap(0);
assert.equal(page.b0,'Filter coffee');
tap(4);
assert.equal(page.b4,'Favorite −');
tap(10,10);
save(7);
check(0,0,limit);
tap(0,0,1);
check(180,180,limit);
tap(2,2,4,2,8,0,11,0);
check(170,170,limit);
page.onDestroy();launch();
check(170,170,limit);
tap(7);check(90,90,limit);
tap(2,2,5,0);
assert.equal(page.title,'Filter coffee');
tap(5,1);
check(0,0,limit);
tap(12,2);
assert.equal(page.value,'Statistics ›');
const beforeStats = writes;
click(panel()[0].children[1]);drain();
assert.equal(page.route,'statistics');
assert.ok(page.note.startsWith('Week'));
tap(3);
assert.equal(page.route,'breakdown');
assert.equal(page.value,'Categories');
tap(11);assert.equal(page.value,'Top by caffeine');
tap(11);assert.equal(page.value,'Top by entries');
tap(10,11,10,10);
assert.equal(page.route,'home');
assert.equal(writes,beforeStats);
console.log('PASS: packed setup, duplicate guard, P1 vectors, reload, servings, favorite, repeat, history, edit, undo and delete.');
// Bind the actual canvas, crown and footer handlers from the SDK output.
page.onDestroy();
stored.clear();
launch();
at(Date.UTC(2025,11,10,12));
tap(2,2,0,0,11,3,2,5,11,4,1,7,0,0,11,7);
assert.equal(page.intake,'Intake today 0 / 200 mg ›');
assert.equal(page.progress,'0px');
assert.equal(page.rail,'#363e49');
tap(5);
const beforeGraph=new Map(stored);
let strokes=0,focused=false;
const canvas={beginPath(){},moveTo(){},lineTo(){},fillRect(){},stroke(){strokes++;}};
page.$refs={plot:{getContext:()=>canvas},knob:{rotation:o=>{focused=o.focus;}}};
function renderFrame(n) {
  assert.ok(frame && !native && !timer);
  const draw=frame;
  frame=null;
  strokes=0;
  draw();
  assert.equal(strokes,n);
}
assert.equal(textAt(face()[0]),'Est. remaining');
assert.equal(page.progress,'144px');
assert.equal(textAt(face()[8].children[0]),'Menu');
tap(12);
assert.equal(page.b11,'Reload');
tap(11);
assert.equal(page.summary,'≈ Bedtime 52 mg · Budget 0 mg');
assert.equal(textAt(face()[6]),page.summary+' ›');
assert.ok(!frame);
tap(10);
assert.equal(page.value,'0 mg');
assert.ok(page.note.endsWith('Bedtime 52 mg'));
tap(10,12);renderFrame(2);
panel()[2].children[0].props.onBubbleEvents.click.call(page,{globalX:233});
drain();
assert.equal(page.value,'R 100   M 0 mg');
renderFrame(2);
const plot=panel()[2].children[0];
function select(x) {plot.props.onBubbleEvents.click.call(page,{globalX:x});}
select(233);
assert.equal(page.cursorX,'256px');
select(353);
assert.equal(page.cursorX,'248px');
assert.ok(!frame);
assert.notEqual(page.value,'R 100   M 0 mg');
select(233);
assert.equal(page.value,'R 100   M 0 mg');
const axis=panel()[4].children;
assert.deepEqual([page.nav0,page.nav1,page.nav2],['Back','','Bedtime']);
assert.deepEqual([page.navWidth0,page.navWidth1,page.navWidth2],['112px','0px','112px']);
assert.equal(page.stepWidth,'84px');
assert.equal(page.stepSize,'48px');
click(axis[2]);
const point=page.title;
assert.notEqual(page.value,'R 100   M 0 mg');
tap(4);
assert.equal(page.route,'graphTools');
assert.equal(page.line6,'Reload');
tap(10);
assert.equal(page.title,point);
click(panel()[4].children[0]);
assert.equal(page.value,'R 100   M 0 mg');
tap(4,2);renderFrame(4);
tap(0);assert.equal(page.b0,'48 h');renderFrame(4);
tap(0);assert.equal(page.b0,'12 h');renderFrame(4);
tap(0);assert.equal(page.b0,'24 h');renderFrame(4);
view()[1].props.onBubbleEvents.click.call(page);
assert.ok(focused);
page.turn({value:51});
assert.notEqual(page.cursorX,'256px');
assert.ok(!frame);
assert.notEqual(page.value,'R 100   M 0 mg');
tap(4);
assert.equal(page.route,'graphTools');
assert.ok(!frame && !focused);
tap(3);
assert.ok(!frame && !focused);
assert.equal(page.value,'89 mg');
tap(10,12);
assert.equal(page.title,'Budget · Base');
assert.equal(page.b1,'100 mg');
assert.ok(page.b5.endsWith('+615m'));
assert.ok(page.note.indexOf(' · Bedtime ')>0);
tap(6);assert.equal(page.title,'Budget · Upper');
tap(7,2,3,0,0,11);
assert.ok(page.note.indexOf('23:00')>=0);
tap(10,4,1,11);
renderFrame(4);
tap(10);
check(100,100,' / 200');
assert.deepEqual(stored,beforeGraph);
console.log('PASS: packed graph, globalX, crown, bounds, peak, sleep and budgets, no writes.');
// F06: test the rendered buttons on the original and compact SDK scripts.
tap(9,12,12);
assert.equal(page.title,'What if? · Base');
tap(0,8,0,11);
assert.equal(page.b5,'Daily 20 mg');
assert.equal(page.b9,'No time');
assert.ok(page.value.startsWith('R ') && page.value.endsWith('!'));
tap(11);
renderFrame(2);
assert.equal(page.value,'R 100 → 180 mg');
select(353);
assert.equal(page.cursorX,'248px');
assert.ok(!frame);
assert.notEqual(page.value,'R 100 → 180 mg');
tap(10,2,6,0,11);
assert.equal(page.b12,'');
assert.ok(page.note.indexOf('13:00')>=0);
tap(3,1,2,4);
assert.equal(page.value,'No upper !');
assert.equal(page.b9,'No upper');
tap(11);
assert.equal(page.value,'R 100 → 180 mg');
tap(10,12,0,10,10,10);
assert.equal(page.face,'466px');
assert.ok(!frame);
assert.deepEqual(stored,beforeGraph);
page.onDestroy();launch();
check(100,100,' / 200');
tap(9,12,12,0,8,0,11,12);
assert.equal(page.title,'Taken? 80 mg');
assert.deepEqual(stored,beforeGraph);
press(1);press(1);drain();
check(180,180,' / 200');
page.onDestroy();launch();
check(180,180,' / 200');
tap(7);check(100,100,' / 200');
console.log('PASS: F06 packed comparison, missing upper, cancel, read-only restart, single confirmed intake.');
// Clean same-build sessions. Inputs use compiled taps, including the
// distinction between starring a recipe and registering its serving.
for (const initial of [0,60]) {
  page.onDestroy();
  stored.clear();
  launch();
  tap(6);
  if (initial) tap(4);
  const prior=new Map(stored);
  tap(0,5,11);
  assert.equal(page.note,'Check input');
  assert.deepEqual(stored,prior);
  tap(8,0,11);
  assert.equal(page.b5,'Recipe');
  press(5);press(5);drain();
  check(initial,initial);
  const slot='internal://app/'+scope;
  const readRoot=()=>JSON.parse(stored.get(slot+'a.json'))[0][3];
  const seq=initial?3:2;
  const recipe={id:'user-'+seq,name:'80 mg #'+seq,size:1,unit:'portion',mg:80,lo:80,hi:80,origin:'manual'};
  assert.deepEqual(readRoot().recipes,[recipe]);
  assert.equal(readRoot().favorites,undefined);
  tap(0,9);
  assert.equal(page.title,recipe.name);
  press(4);press(4);drain();
  page.onDestroy();
  context.$app=evaluate(root+'app.js');
  launch();
  check(initial,initial);
  assert.deepEqual(readRoot().recipes,[recipe]);
  assert.deepEqual(readRoot().favorites,[recipe.id]);
  assert.equal(readRoot().count,initial?1:0);
  assert.equal(stored.get(slot+'d0a.json'),prior.get(slot+'d0a.json'));
  tap(0);
  assert.equal(page.b0,recipe.name);
  tap(0);
  check(initial+80,initial+80);
}
console.log('PASS: manual Recipe with and without +60 on Lite array API, invalid input, Favorite and restart.');
for (const kind of ['manual','copy','calculator']) {
  page.onDestroy();
  stored.clear();
  stored.set('internal://app/cl2_a.json','untouched');
  launch();
  tap(6,4); // Skip setup and log 60 mg.
  if (kind==='manual') tap(0,5,8,0,11,5);
  if (kind==='copy') tap(0,4,6,8,0,11);
  if (kind==='calculator') tap(0,6,2,1,0,11,5,1,11,4,8,0,11,3,5,0,11,6);
  check(60,60);
  tap(0,9);
  const name=page.title;
  assert.equal(page.b4,'Favorite +');
  const slot='internal://app/cf16_';
  const before=stored.get(slot+'d0a.json');
  assert.ok(before);
  if (kind==='manual') {
    fault=true;
    tap(4);
    assert.equal(page.value,'F-WA-302');
    assert.equal(page.note,'Retry read');
    tap(0);check(60,60);
    tap(0,9);
    assert.equal(page.b4,'Favorite +');
  }
  press(4);press(4);drain();
  check(60,60);
  assert.equal(stored.get(slot+'d0a.json'),before);
  assert.equal(stored.get(slot+'a.json'),stored.get(slot+'b.json'));
  const rootData=JSON.parse(stored.get(slot+'a.json'))[0][3];
  assert.equal(rootData.recipes.length,1);
  assert.deepEqual(rootData.favorites,[rootData.recipes[0].id]);
  page.onDestroy();
  context.$app=evaluate(root+'app.js');
  launch();
  check(60,60);
  tap(0);
  assert.equal(page.b0,name);
  tap(9);
  assert.equal(page.b4,'Favorite −');
  tap(10);
  press(0);press(0);drain();
  const total=kind==='calculator'?100:140;
  check(total,total);
  page.onDestroy();launch();
  check(total,total);
  tap(7);check(60,60);
  assert.equal(stored.get('internal://app/cl2_a.json'),'untouched');
}
console.log('PASS: isolated manual/copy/calculator Favorite, failed write, exact journal, restart and single serving.');
if (process.argv[3] && process.argv[3]!=='--original') {
  const baseline = readBin(process.argv[3]);
  for(const key of targets) assert(files.has(key));
  assert.equal(bundle, baseline.bundle);
  assert.deepEqual([...files.keys()].sort(), [...baseline.files.keys()].sort());
  for (const [path, content] of files) {
    if (path === 'config.json') continue;
    assert(content.equals(baseline.files.get(path)), 'Unexpected payload change: ' + path);
  }
  const expected = normalizedConfig(JSON.parse(baseline.files.get('config.json').toString('utf8')));
  assert.deepEqual(config, expected);
  console.log('PASS: normalized config, both scripts match compacted SDK output, every other byte unchanged.');
}


// Optional fixture from an accepted package. Do not include any old BIN in the build.
for (const version of [2,3]) {
  const filename=process.env['P'+version+'_BIN'];
  if (!filename) continue;
  const prior=readBin(filename);
  assert.equal(prior.bundle,bundle);
  assert.equal(JSON.parse(prior.files.get('config.json')).app.version.code,5+version);
  files.set('prior.js',prior.files.get(root+'pages/index/index.js'));
  page.onDestroy();
  stored.clear();
  scope='cl2_';
  launch('prior.js');
  function old(row,i) {
    const control=page.render(page).children[row];
    (i===undefined?control:control.children[i]).props.onBubbleEvents.click.call(page);
    drain();
  }
  assert.equal(page.status,'P'+version+' / Ready');
  old(6,1);old(5,0);old(5,1);
  assert.equal(page.todayText,'Today: 160 mg');
  if(version===3) {old(8);old(5,2);old(6,0);}
  page.onDestroy();
  // Optional format fixtures only. The test HAP never imports older files.
  scope='cf16_';
  for (const [key,value] of [...stored]) stored.set(key.replace('cl2_',scope),value);
  const oldFiles=new Map(stored);
  launch();
  assert.deepEqual(stored,oldFiles);
  check(160,160,limit);
  tap(0);
  if(version===3) {
    assert.equal(page.b0,'Filter coffee');
    tap(0);
  } else tap(4,2,0);
  const sum=version===3?250:240;
  check(sum,sum,limit);
  page.onDestroy();launch();
  save(7);check(160,160,limit);
  save(7);check(60,60,limit);
  console.log('PASS: P'+version+' fixture, byte-identical initial files, limit, catalog and mixed undo.');
}

// Interrupt before the first background dispatch, without a clock delay.
// Exercise the SDK's HML keys and the journal in the candidate BIN.
function january(day) {
  vm.runInContext('Date.now=function(){return new Date(2026,0,'+day+',12).getTime()}',context);
}
for (const mode of ['same','absorption','changed','repeat','control','excess','twice']) {
  page.onDestroy();
  stored.clear();
  january(1);launch();tap(2,1,0,0,11,7);
  const profile=['same','absorption','changed'].includes(mode);
  for (let d=3;d<=9;d++) {
    january(d);
    if (profile && d===6) {
      if (mode==='changed') tap(12,3,1,0,2,0,0,11,5);
      else tap(12,3,0,...(mode==='same'?[]:[3]),8);
    }
    tap(12,profile && d===6?6:4);
  }
  page.onDestroy();
  january(10);
  if (!profile) {
    launch(undefined,mode!=='control');
    if (mode!=='control') assert(timer && !page.busy);
    if (mode==='excess') tap(12,6);
    else tap(1);
    assert.equal(page.title,mode==='excess'?'Today 150 / 100 mg':'Today 60 / 100 mg');
    page.onDestroy();january(11);
    if (mode==='twice') {
      launch(undefined,true);
      assert(timer && !page.busy);
      tap(1);page.onDestroy();january(12);
    }
  }
  launch();
  const mark=writes;
  click(face()[2]);drain();
  click(panel()[0].children[1]);drain();
  if (mode==='control') {
    tap(11,11);
    assert.match(page.note,/^Year/);
    assert.equal(page.b4,'Avg. last drink · 12:00');
    tap(11);
  }
  tap(11,5);
  assert.equal(page.route,'goalsReport');
  const current=[page.value,page.note,page.line2];
  const earned=JSON.parse(stored.get('internal://app/cf16_a.json'))[0][3].awards;
  if (profile) {
    assert.deepEqual(current,mode==='changed'
      ? ['100%','Month · 5 / 5','Goal unavailable · 2']
      : ['85.71%','Month · 6 / 7','Goal unavailable · 0']);
  } else {
    assert.equal(page.note,mode==='twice'?'Month · 9 / 9':mode==='excess'?'Month · 7 / 8':'Month · 8 / 8');
    assert.deepEqual(earned,['regularity','daily'].map(type=>({type,level:7,day:20260109})));
  }
  page.onDestroy();launch();
  assert.equal(writes,mark);
  console.log('PASS packed P6',mode,current,earned);
}

// Interrupt a native read already in flight and deliver its stale callback.
function ledger(){
  return JSON.parse(stored.get('internal://app/cf16_a.json'))[0][3];
}
function interruptRepeat(){
  launch(undefined,true);
  assert(timer && !page.busy);
  const fn=timer;
  timer=null;fn();
  const op=native;
  assert(op && op.text===undefined);
  press(1);
  assert.equal(page.note,'Saving...');
  native=null;
  op.success({text:stored.get(op.uri)});
  op.fail('duplicate',300);
  drain();
  assert.equal(page.title,'Today 60 / 100 mg');
}
const pendingCases={
  control:[],theme:[12,3,2,1,4],language:[12,3,2,0,4],volume:[12,3,2,2,4],
  alerts:[12,3,3,0,2],absorption:[12,3,0,3,8],recipe:[0,5,8,0,11,5],favorite:[0,4,4],
  failed:[12,3,2,1,4],awardFail:[],twice:[12,3,2,1,4]
};
for(const [mode,steps] of Object.entries(pendingCases)){
  page.onDestroy();
  stored.clear();
  january(1);launch();tap(2,1,0,0,11,7);
  for(let d=3;d<=9;d++){january(d);tap(12,4);}
  page.onDestroy();january(10);
  interruptRepeat();
  const before=ledger();
  assert.deepEqual([before.pendingFrom,before.pendingDay],[20260109,20260110]);
  assert.deepEqual(before.awards,[]);
  if(mode==='failed') fault=true;
  tap(...steps);
  const after=ledger();
  assert.deepEqual([after.pendingFrom,after.pendingDay],[20260109,20260110],mode);
  if(mode==='theme') assert.equal(after.ui.theme,1);
  if(mode==='language') assert.equal(after.ui.lang,'ru');
  if(mode==='volume') assert.equal(after.ui.oz,true);
  if(mode==='alerts') assert.equal(after.ui.silent,true);
  if(mode==='absorption') assert.equal(after.profiles.at(-1)[1],20);
  if(mode==='recipe') assert.equal(after.recipes.length,1);
  if(mode==='favorite') assert.equal(after.favorites.length,1);
  if(mode==='failed') {
    assert.equal(page.route,'error');
    assert.deepEqual(after,before);
  }
  page.onDestroy();
  if(mode==='twice'){
    january(11);interruptRepeat();tap(12,3,2,2,4);page.onDestroy();
  }
  if(mode==='awardFail'){
    fault=true;launch();
    assert.equal(page.route,'error');
    assert.deepEqual(ledger(),before);
    page.onDestroy();
  }
  launch();
  const earned=ledger().awards;
  const mark=writes;
  page.onDestroy();january(mode==='twice'?12:11);launch();
  click(face()[2]);drain();click(panel()[0].children[1]);drain();tap(11,5);
  assert.match(page.note,mode==='twice'?/9 \/ 9$/:/8 \/ 8$/);
  assert.deepEqual(earned,['regularity','daily'].map(type=>({type,level:7,day:20260109})));
  assert.deepEqual(ledger().awards,earned);
  assert.equal(writes,mark);
  console.log('PASS pending Repeat',mode,page.note,earned);
}

// A no-award scan completed on Jan 8's root. Repeat commits Jan 9 to A
// before B fails. Reload must not spend that scan on the recovered root.
for(const failure of ['WB-302','VB-DIFF']) {
  for(const mode of ['control','theme','language','absorption','recipe','favorite']) {
    page.onDestroy();
    stored.clear();
    january(1);launch();tap(2,1,0,0,11,7,12,4);
    for(let d=3;d<=8;d++){january(d);tap(12,4);}
    page.onDestroy();january(9);launch();
    assert.equal(ledger().pendingDay,20260108);
    assert.deepEqual(ledger().awards,[]);
    fault=failure;
    tap(1);
    assert.equal(page.route,'error');
    assert.equal(page.value,failure);
    const recovered=ledger();
    assert.equal(recovered.pendingDay,20260109);
    assert.equal(recovered.pendingFrom,undefined);
    const before=writes;
    tap(0);
    assert.equal(page.title,'Today 60 / 100 mg');
    assert.equal(writes,before);
    tap(...pendingCases[mode]);
    if(mode!=='control') assert.ok(writes>before);
    assert.equal(ledger().pendingDay,20260109,mode);
    assert.deepEqual(ledger().awards,[]);
    page.onDestroy();january(10);launch();
    const expected=['regularity','daily'].map(type=>({type,level:7,day:20260109}));
    assert.deepEqual(ledger().awards,expected);
    const mark=writes;
    page.onDestroy();launch();
    click(face()[2]);drain();click(panel()[0].children[1]);drain();tap(11,5);
    assert.match(page.note,/7 \/ 7$/);
    assert.deepEqual(ledger().awards,expected);
    assert.equal(writes,mark);
    console.log('PASS recovered Repeat',failure,mode,page.note);
  }
}
