import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runtime } from '../src/watch/runtime.js';
import { runInNewContext } from 'node:vm';
import { product } from '../src/product.js';

export function watchPage(f, clock) {
  const source = readFileSync('wearable/entry/src/main/js/MainAbility/pages/index/index.js','utf8');
  const imports = "import file from '@system.file';\nimport device from '@system.device';\nimport { product } from '../../common/product';";
  assert.ok(source.startsWith(imports));
  const makeProduct=(...args)=>{
    const controller=product(...args);
    if (clock.capture) clock.capture(controller);
    return controller;
  };
  const page = runInNewContext(source.replace(imports,'').replace('export default','var page =')+'\npage',
    {product:makeProduct,$app:{journal:runtime},device:{getInfo:o=>o.success({language:clock.language || "en"})},file:f.file,Date:{now:()=>clock.now},setTimeout:f.later,clearTimeout:f.clear});
  Object.assign(page,page.data);
  page.onInit();
  return page;
}

export function screen(f,clock) {
  const page=watchPage(f,clock);
  page.onShow();
  f.drain();
  return page;
}

export function tap(f,p,...keys) {
  for(const key of keys) {p['k'+key]();f.drain();}
}
