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

test('D05 Ludwig 2014 tables 1 and 2, regular light roast',()=>{
  const result=coffee({kind:'arabica',method:'espresso',grams:18.6,
    w:{value:0.013,lo:null,hi:null},eta:{value:0.68,lo:null,hi:null}});
  assert.ok(Math.abs(result.mg-164.424)<1e-10);
  assert.deepEqual(storedDose(result.mg,result),{mg:164,lo:null,hi:null});
});

// Protocols and evidence gaps in docs/P3_SOURCES.md. Synthetic manual inputs only.
const grams={espresso:18,filter:16,press:20,turkish:7,moka:14,cup:8,aeropress:15,cold:30};
test('D05 covers every approved brew method',()=>{
  assert.deepEqual([...methods].sort(),Object.keys(grams).sort());
});
for (const method of methods) test('D05 manual '+method,()=>{
  const r={...recipe,method,grams:grams[method]};
  assert.equal(coffee(r).mg,8*r.grams);
  assert.deepEqual(coffee({...r,w:{value:0.02,lo:null,hi:null}}),
    {mg:16*r.grams,lo:null,hi:null});
  assert.equal(coffee({...r,eta:{value:0.5,lo:null,hi:null}}).mg,5*r.grams);
  for (const value of [-0.01,1.01,Infinity,NaN,null]) {
    assert.throws(()=>coffee({...r,fraction:value}));
    assert.throws(()=>coffee({...r,eta:{value,lo:null,hi:null}}));
    assert.throws(()=>coffee({...r,w:{value,lo:null,hi:null}}));
  }
  assert.throws(()=>coffee({...r,eta:undefined}));
  assert.throws(()=>coffee({...r,drankMl:301,totalMl:300}));
});
