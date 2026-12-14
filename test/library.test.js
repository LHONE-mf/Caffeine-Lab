import {test} from 'node:test';
import assert from 'node:assert/strict';
import {items} from '../src/catalog/items.js';
import {byVolume,serving,list,favorite,frequent} from '../src/catalog/library.js';
import {saveRecipe,removeRecipe} from '../src/catalog/recipes.js';
import {run,all,interruptEvery} from '../tools/journal-host.js';
import {add,undo,repeat,clearData} from '../src/storage/journal.js';

const filesOf=()=>new Map();
const read=(files)=>run(files,null,(db,done)=>done(db.root)).value;
const change=fn=>(db,done)=>done(fn(db));
const dose=item=>(db,done)=>add(db,serving(item,1,'ru'),1,0,1,done);
test('D06 copy, change, delete, repeat and update do not mutate old snapshots',()=>{
  const files=filesOf();
  const base=items[0];
  const copy=run(files,1,change(db=>saveRecipe(db,{...base,name:'Мой кофе'}))).value;
  assert.notEqual(copy.id,base.id);
  run(files,2,dose(copy));
  run(files,3,change(db=>favorite(db.root,copy.id,true)));
  run(files,4,change(db=>saveRecipe(db,{...copy,name:'Новый',mg:100})));
  assert.equal(list(read(files))[0].mg,100);
  assert.equal(base.mg,80);
  const remove=change(db=>removeRecipe(db.root,copy.id));
  interruptEvery(files,5,remove,f=>{
    const r=read(f);
    assert.equal(r.favorites.length,r.recipes.length);
    assert.equal(all(f).value[0].mg,80);
  });
  run(files,5,remove);
  run(files,6,(db,done)=>repeat(db,2,0,done));
  assert.deepEqual(all(files).value.map(x=>[x.name,x.mg,x.hi]),[['Мой кофе',80,null],['Мой кофе',80,null]]);
  run(files,7,dose({...base,mg:77,names:{ru:'Старая версия'}}));
  assert.equal(all(files).value[2].mg,77);
  assert.equal(all(files).value[2].name,'Старая версия');
  assert.equal(list(read(files))[0].mg,80);
});
test('D06 favorite, raw formula, frequency and both reset scopes',()=>{
  const f=filesOf();
  const recipe=run(f,1,change(db=>saveRecipe(db,{name:'Cup',size:1,unit:'portion',
    formula:{kind:'unknown',method:'instant',grams:3,w:{value:0.02,lo:0.01,hi:null}}}))).value;
  run(f,2,change(db=>favorite(db.root,recipe.id,true)));
  run(f,3,dose(items[1]));
  run(f,4,dose(recipe));
  run(f,5,dose(recipe));
  assert.equal(run(f,null,frequent).value[0].mg,60);
  run(f,6,undo);
  run(f,7,undo);
  assert.deepEqual(run(f,null,frequent).value.map(x=>x.id),['filter']);
  run(f,8,(db,done)=>clearData(db,'history',true,1,0,done));
  assert.deepEqual(list(read(f))[0],recipe);
  assert.deepEqual(run(f,null,frequent).value,[]);
  run(f,9,(db,done)=>clearData(db,'all',true,1,0,done));
  assert.deepEqual(list(read(f)),items);
  assert.equal(read(f).favorites,undefined);
});
test('D07 serving, US volume, provenance and localization',()=>{
  for (const item of items) for (const lang of ['ru','en','zh']) {
    const d=serving(item,1.5,lang);
    assert.equal(d.name,item.names[lang]);
    assert.equal(d.mg,Math.round(item.mg*1.5));
    assert.equal(d.source,item.market==='EU'?'reference':'manufacturer');
    assert.equal(d.hi,null);
    assert.equal(d.lo,null);
  }
  assert.equal(byVolume(items[4],177.441177375,'en').mg,17);
  assert.equal(byVolume(items[3],500,'zh').mg,160);
  assert.throws(()=>byVolume(items[6],50,'ru'));
  assert.throws(()=>serving(items[0],0,'ru'));
});
