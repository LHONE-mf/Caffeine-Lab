import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {fakeFile} from '../../fake-file.js';

const root='/assets/js/MainAbility/';
const normal='com.lhonemf.caffeinelab', test='com.lhonemf.gt6fixture';
function inspect(path,id,pages) {
  const bin=readFileSync(path);
  let i=0;
  function take(n) {
    assert(n>=0 && i+n<=bin.length);
    i+=n;
    return bin.subarray(i-n,i);
  }
  function string() {return take(take(4).readUInt32BE()).toString();}
  assert.equal(take(1)[0],190);
  assert.equal(string(),id);
  const files=new Map();
  while (i<bin.length) {
    const name=string(), dir=string(), key=dir?dir+'/'+name:name;
    assert(!files.has(key));
    const data=take(Number(take(8).readBigUInt64BE()));
    if (name.endsWith('.js')) {
      assert(data.length<=49152);
      console.log(id,key,data.length);
    }
    files.set(key,data);
  }
  const config=JSON.parse(files.get('config.json'));
  const manifest=JSON.parse(files.get(root+'manifest.json'));
  assert.equal(config.app.bundleName,id);
  assert.equal(config.module.package,id);
  assert.equal(manifest.appID,id);
  assert.deepEqual(config.app.version,{code:35,name:'0.1.34'});
  assert.deepEqual(config.module.js[0].pages,pages);
  assert.deepEqual(manifest.pages,pages);
  assert(!config.module.reqPermissions);
  assert.equal(config.module.abilities[0].label,'$string:MainAbility_label');
  assert(files.get('/assets/entry/resources.index').includes((id===test?'TEST GT6':'Caffeine Lab')+'\0'));
  assert(!bin.includes(id===test?normal:test));
  assert(!bin.includes(id===test?'cf16_':'gt6t_'));
  return files;
}
const index='pages/index/index', bench='pages/bench/bench';
const base=inspect(process.argv[2],normal,[index]);
const files=inspect(process.argv[3],test,[bench,index]);
const script=name=>files.get(root+name+'.js').toString();
assert(script('app').includes('gt6t_') && base.get(root+'app.js').includes('cf16_'));
assert(script(index).includes('TEST') && script(bench).includes('Synthetic'));
assert.deepEqual([...files.keys()].filter(k=>k.endsWith('.js')).sort(),['app',bench,index].map(n=>root+n+'.js'));

process.env.TZ='America/New_York';
const disk=new Map();
function launch() {
  const f=fakeFile(disk);
  let route;
  const file={};
  for (const op of ['readText','writeText','delete']) file[op]=args=>{
    assert.match(args.uri,/^internal:\/\/app\/gt6t_(started|[ab]|[di]\d+[ab]|p\d+)\.json$/);
    f.file[op]({...args,uri:args.uri.replace('gt6t_','cl2_')});
  };
  const apis={'system.file':file,'system.router':{replace:o=>{route=o.uri;}},
    'system.device':{getInfo:o=>o.success({language:'en'})}};
  const ctx=vm.createContext({
    ViewModel:function(o){Object.assign(this,o,o.data);},
    requireNative:name=>apis[name],setTimeout:f.later,clearTimeout:f.clear
  });
  vm.runInContext('Date.now=()=>Date.UTC(2025,11,31,12);delete Array.prototype.includes',ctx);
  ctx.$app=vm.runInContext(script('app'),ctx);
  const page=vm.runInContext(script(bench),ctx);
  page.start=()=>{
    page.open();
    assert.equal(route,index);
    const home=vm.runInContext(script(index),ctx);
    home.onInit();
    home.onShow();
    f.drain();
    console.log('OPEN',home.route,home.title,home.value);
    assert.equal(home.route,'home');
    return (...keys)=>{
      for (const k of keys) {home['k'+k]();f.drain();}
      return home;
    };
  };
  page.drain=f.drain;
  return page;
}
for (const [action,n] of [['zero',0],['year',1825],['five',9125]]) {
  const p=launch();
  p[action]();p.reset();p.drain();
  console.log(p.status,p.detail);
  assert.equal(p.status,'BASE '+n+' / '+n*40+' mg');
  const reopened=launch();
  reopened.verify();reopened.drain();
  assert.equal(reopened.status,p.status);
  const tap=reopened.start();
  const year=tap(12,2,16,11,11);
  console.log(year.note,year.value);
  assert.match(year.note,/^Year/);
  assert.equal(year.value,n?'200 mg/day':'—');
  tap(10,10);
  if (n) {
    const graph=tap(12,9);
    console.log(graph.route,graph.note);
    assert.equal(graph.route,'dense');
    tap(10);
  }
  assert.equal(tap(12,4).title,'Today 60 / 200 mg');
  const after=launch();
  after.verify();after.drain();
  assert.equal(after.status,'ADD '+(n+1)+' / '+(n*40+60)+' mg');
  if (n) {
    after[action]();after.reset();after.drain();
    after.start()(12,2,0,2,4,2,9,0,11,0);
    const edited=launch();
    edited.verify();edited.drain();
    assert.equal(edited.status,'EDIT '+n+' / '+(n*40+10)+' mg');
    edited.start()(12,2,0,2,5,1);
    const deleted=launch();
    deleted.verify();deleted.drain();
    assert.equal(deleted.status,'DEL '+(n-1)+' / '+(n*40-80)+' mg');
  }
}
