import {test} from 'node:test';
import assert from 'node:assert/strict';
import {coffee,methods} from '../src/catalog/coffee.js';
import {storedDose} from '../src/dose.js';

const w={value:0.01,lo:0.008,hi:null};
const eta={value:0.8,lo:0.75,hi:0.9};
const recipe={method:'filter',kind:'arabica',grams:10,w,eta};
test('D04 dry, blend, unknown, decaf and instant',()=>{
  assert.deepEqual(coffee({...recipe,fraction:0.5}),{mg:40,lo:30,hi:null});
  const blend={...recipe,kind:'blend',arabicaShare:0.25,arabica:w,
    robusta:{value:0.02,lo:0.012,hi:0.03},w:undefined};
  assert.ok(Math.abs(coffee(blend).mg-140)<1e-10);
  assert.equal(storedDose(coffee(blend).mg,coffee(blend)).mg,140);
  assert.equal(coffee({...blend,arabicaShare:0}).hi,270);
  for (const kind of ['unknown','decaf','robusta']) {
    assert.equal(coffee({...recipe,kind}).mg,80);
    assert.throws(()=>coffee({...recipe,kind,w:undefined}));
  }
  assert.equal(coffee({...recipe,method:'instant',eta:undefined,drankMl:60,totalMl:240}).mg,25);
  assert.throws(()=>coffee({...recipe,method:'instant'}));
  assert.throws(()=>coffee({...blend,arabicaShare:1.1}));
  assert.throws(()=>coffee({...recipe,drankMl:1,totalMl:0}));
});
