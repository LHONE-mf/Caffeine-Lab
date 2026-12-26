import {test} from 'node:test';
import assert from 'node:assert/strict';
import {verify} from '../tools/registry.js';

test('reject missing provenance, market mismatch, duplicates and implicit bounds',()=>{
  const row={id:'test',group:'tea',source:'s',market:'EU',unit:'ml',size:200,
    mg:50,lo:null,hi:null,basis:'fixture',names:{ru:'Тест',en:'Test',zh:'测试'}};
  const s={url:'https://example.org/test',checked:'2026-12-14',kind:'reference',
    market:'EU',license:'fixture',reason:'test'};
  verify([row],{s});
  for (const key of Object.keys(row)) assert.throws(()=>verify([{...row,[key]:undefined}],{s}));
  for (const key of Object.keys(s)) assert.throws(()=>verify([row],{s:{...s,[key]:undefined}}));
  for (const patch of [{market:'US'},{size:0},{hi:49},{lo:51},{names:{en:'X'}}])
    assert.throws(()=>verify([{...row,...patch}],{s}));
  assert.throws(()=>verify([row,row],{s}));
});

import {sources} from '../tools/sources.js';
import {items} from '../src/catalog/items.js';

test('D02 independently transcribed serving labels, all six categories',()=>{
  verify(items,sources);
  assert.equal(new Set(items.map(x=>x.group)).size,6);
  assert.deepEqual(items.map(x=>[x.id,x.source,x.size,x.unit,x.mg]),[
    ['espresso','efsa',60,'ml',80],['filter','efsa',200,'ml',90],
    ['black-tea','efsa',220,'ml',50],['red-bull-gb','rb',250,'ml',80],
    ['coke-us','coke',12,'fl oz US',34],['diet-us','coke',12,'fl oz US',46],
    ['gu-jet-us','gu',1,'packet',40],['plain','efsa',50,'g',25],['milk','efsa',50,'g',10]
  ]);
  assert(items.every(x=>x.lo===null && x.hi===null));
});

import {serving,byVolume} from '../src/catalog/servings.js';
import {volumeMg} from '../src/dose.js';
import {label} from '../src/watch/labels.js';

test('H20 serving, fractional dose and concentration preserve provenance in each locale',()=>{
  const ml={espresso:60,filter:200,'black-tea':220,'red-bull-gb':250,
    'coke-us':354.88235475,'diet-us':354.88235475};
  for (const item of items) {
    for (const lang of ['ru','en','zh']) {
      assert.ok(label(lang,item.group));
      const half=serving(item,0.5,lang);
      assert.deepEqual(half,{drinkId:item.id,name:item.names[lang],portion:0.5,
        mg:Math.round(item.mg/2),lo:null,hi:null,source:sources[item.source].kind});
      const size=ml[item.id];
      if (!size) {
        assert.throws(()=>byVolume(item,100,lang));
        continue;
      }
      assert.equal(byVolume(item,size,lang).mg,item.mg);
      assert.equal(byVolume(item,100,lang).mg,Math.round(item.mg*100/size));
    }
  }
  assert.equal(volumeMg(250,32),80);
});
