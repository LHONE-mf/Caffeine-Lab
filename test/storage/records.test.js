import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bytes,pack,unpack,encode,decode,localDay} from '../../src/storage/records.js';
const at = Date.UTC(2026,11,31,23,30);
const d = {id:1,at,offset:60,day:20270101,mg:80,lo:60,hi:null,
  absorptionHalfLifeMinutes:10,eliminationHalfLifeHours:5,portion:1.5,
  name:'Кофе 咖啡 ☕️ 🫘',source:'manual',drinkId:'quick80'};
test('C01 bounded checksummed JSON, UTC and immutable local date',()=>{
  assert.equal(localDay(at,-60),20261231);
  const text = pack('d1',2,encode(d));
  assert.equal(bytes(text),Buffer.byteLength(text));
  assert.deepEqual(decode(unpack(text,'d1').value),d);
  for (const invalid of [text.slice(0,-1),text.replace('80','90'),text+' ',null,'{}']) {
    assert.throws(()=>unpack(invalid,'d1'));
  }
  assert.throws(()=>unpack(text,'d2'));
  assert.throws(()=>bytes('\ud800'));
  for (const bad of [{id:0},{day:20261231},{mg:NaN},{hi:10},{portion:0},{offset:841},
    {name:''},{source:null},{drinkId:1},{absorptionHalfLifeMinutes:0}]) {
    assert.throws(()=>encode({...d,...bad}));
  }
});
