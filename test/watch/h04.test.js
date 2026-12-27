import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {fakeFile} from '../../tools/fake-file.js';
import {screen,tap} from '../../tools/watch-host.js';

test('H04 full history to goal report through the text bindings in all three languages',()=>{
  const hml=readFileSync('wearable/entry/src/main/js/MainAbility/pages/index/index.hml','utf8');
  for(const [language,intake,stats,pager,goal] of [
    ['ru','Выпито сегодня','Статистика','Время и цель','В пределах цели'],
    ['en','Intake today','Statistics','Time & goal','Within goal'],
    ['zh','今日摄入','统计','时间与目标','达标']
  ]) {
    const f=fakeFile(),p=screen(f,{language,now:new Date(2026,11,15,12).getTime()});
    // Resolve the handler from the displayed field, without the probe's automatic page flip.
    function follow(field,label,route) {
      assert.equal(p[field],label+' ›');
      const nodes=hml.match(/<text [^>]+>[^<]*<\/text>/g).filter(node=>node.includes('{{ '+field+' }}'));
      assert.equal(nodes.length,1,field);
      const handler=nodes[0].match(/onclick="(\w+)"/);
      assert.ok(handler,field);
      p[handler[1]]();
      f.drain();
      assert.equal(p.route,route);
    }
    tap(f,p,2,2,0,0,11,7,12,5,1,1,1);
    const before=new Map(f.files);
    assert.equal(p.face,'466px');
    assert.equal(p.daySize,language==='zh'?'25px':'22px');
    follow('intake',intake+' 400 / 200 mg','history');
    assert.equal(p.panel,'466px');
    assert.equal(p.heading,'72px');
    assert.equal(p.row3,'50px');
    assert.equal(p.turnHeight,'40px');
    assert.notEqual(p.valueBg,p.bg);
    follow('value',stats,'statistics');
    assert.equal(p.turnHeight,'60px');
    follow('pager',pager,'statistics');
    assert.equal(p.row1,'54px');
    assert.notEqual(p.tone2,p.bg);
    follow('line2',goal,'goalsReport');
    assert.equal(p.title,goal);
    assert.equal(p.value,'—');
    assert.deepEqual(f.files,before);
    p.onDestroy();
  }
});

test('H04 watch shortcuts show the serving dose, edit without logging and repeat once',()=>{
  for (const language of ['ru','en','zh']) {
    const f=fakeFile(),p=screen(f,{language,now:Date.UTC(2026,11,15,12)});
    tap(f,p,6,0,4,4);
    const before=new Map(f.files);
    p.k0();
    f.drain();
    assert.equal(p.route,'add');
    assert.match(p.note,/^\+ = .+/);
    assert.match(p.line0,/^\+ /);
    assert.match(p.line1,/ 80 mg ›$/);
    p.s1();
    f.drain();
    assert.equal(p.route,'catalog');
    assert.equal(p.value,'80 mg');
    p.s8();
    f.drain();
    assert.equal(p.route,'add');
    assert.deepEqual(f.files,before);
    p.s0();
    f.drain();
    assert.equal(p.value,'80 mg');
    assert.match(p.repeatLabel,/^\+ /);
    p.k1();p.k1();f.drain();
    assert.equal(p.value,'160 mg');
    p.k7();f.drain();
    assert.equal(p.value,'80 mg');
    p.onDestroy();
  }
});
