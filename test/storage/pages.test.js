import {test} from 'node:test';
import assert from 'node:assert/strict';
import {monthOf, fits, pageText, readRows} from '../../src/storage/pages.js';
import {localDay, unpack} from '../../src/storage/records.js';

test('C03 partition by original local month, UTF-8 bytes and whole rows',()=>{
  const rows=[];
  let pages=0;
  for (let i=0;i<100;i++) {
    const at = Date.UTC(2026,11,31,23,30)+i*60000;
    const d={id:i+1,at,offset:0,day:localDay(at,0),mg:0,lo:0,hi:0,absorptionHalfLifeMinutes:10,
      eliminationHalfLifeHours:5,portion:1,source:'manual',drinkId:'tea',name:'茶 и кофе'.repeat(14)};
    if (rows.length && (monthOf(rows[0])!==monthOf(d) || !fits('d',3,rows.concat(d)))) {
      const text=pageText('d',3,rows);
      assert.ok(Buffer.byteLength(text)<=3072);
      assert.deepEqual(readRows(unpack(text,'d').value,monthOf(rows[0])),rows);
      pages++;
      rows.length=0;
    }
    rows.push(d);
  }
  assert.ok(pages>5);
  assert.throws(()=>fits('d',1,[{...rows[0],name:'茶'.repeat(1400)}]));
  assert.ok(fits('d',1,[{...rows[0],name:'茶'.repeat(1100)}]));
});
