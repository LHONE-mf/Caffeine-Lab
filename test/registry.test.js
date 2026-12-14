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
