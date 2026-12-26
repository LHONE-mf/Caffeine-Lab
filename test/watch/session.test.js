import { runtime } from '../../src/watch/runtime.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sessionSummary, quickDose } from '../../src/caffeine.js';
import { HOUR } from '../../src/kinetics.js';

test('B12 product summary uses V1 across midnight, rejects future records and keeps zero', () => {
  const entries = [quickDose(100,0),quickDose(0,5*HOUR)];
  assert.equal(sessionSummary(entries,0,5*HOUR).today,100);
  const s = sessionSummary(entries,1,5*HOUR);
  assert.equal(s.today,0);
  assert.equal(s.goal.minutes,315);
  assert.ok(Math.abs(s.remaining-51.724137928)<1e-8);
  assert.throws(() => sessionSummary(entries,0,0));
  assert.throws(() => sessionSummary([],2,1));
  assert.throws(() => quickDose(-1,0));
  assert.equal(sessionSummary([quickDose(25,1)],0,1).goal.minutes,0);
  assert.equal(sessionSummary([quickDose(25000,0)],0,1).goal.reason,'over-48h');
});

import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { product } from '../../src/product.js';
import { fakeFile } from '../../tools/fake-file.js';
import { add } from '../../src/storage/journal.js';
import { daily } from '../../src/storage/summary.js';
import { all, run, sample } from '../../tools/journal-host.js';
import { streaksOnOpen } from '../../host/streaks.js';

function screen(f, clock) {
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
  page.onShow();
  f.drain();
  return page;
}

function tap(f,p,...keys) {
  for(const key of keys) {p['k'+key]();f.drain();}
}
test('C12 retains P1 handler vectors with persistence across restart and clock rollback',()=>{
  const f=fakeFile(),clock={now:Date.UTC(2026,0,1,12)};
  let p=screen(f,clock);
  assert.equal(f.calls.filter(c=>c.write).length,0);
  tap(f,p,6);
  p.k5();p.k5();
  assert.equal(p.note,'Saving...');
  f.drain();
  assert.equal(p.b8,'25 mg · 10:15');
  assert.equal(p.note,'Saved');
  p.onDestroy();
  clock.now--;
  p=screen(f,clock);
  assert.equal(p.value,'Calculation error');
  assert.equal(p.title,'Error');
  clock.now+=1+5*HOUR;
  p.onShow();f.drain();
  assert.equal(p.value,'52 mg');
  tap(f,p,7);
  assert.equal(p.value,'0 mg');
  tap(f,p,4,5,6);
  assert.equal(p.b8,'25 mg · 18:25');
  tap(f,p,3,1,0,1,0,0,11,5);
  assert.equal(p.note,'Saved · Over goal');
  clock.now+=48*HOUR;
  p=screen(f,clock);
  assert.equal(p.title,'Today 0 / 100 mg');
  assert.equal(p.value,'<1 mg');
});

test('C12 failed write requires reload, original is retained, no automatic retry after hide',()=>{
  const f=fakeFile(),p=screen(f,{now:Date.UTC(2026,0,1,12)});
  tap(f,p,6,4);
  p.k5();f.drain('torn',4);
  assert.equal(p.note,'Retry read');
  assert.equal(p.title,'Error');
  tap(f,p,5,0);
  assert.equal(p.value,'60 mg');
  p.k6(); f.dispatch();
  p.onHide();p.onShow();f.reply();f.drain();
  assert.equal(p.value,'60 mg');
  assert.equal(p.note,'Remaining');
});
test('D07 watch entry, portion, busy guard, favorite after restart and recovery',()=>{
  const f=fakeFile(),clock={now:Date.UTC(2026,0,1,12)};
  let p=screen(f,clock);
  tap(f,p,6,4,0,4);
  assert.equal(p.title,'Espresso');
  tap(f,p,1);
  assert.equal(p.title,'Filter coffee');
  tap(f,p,3,1,15,5,11);
  assert.equal(p.value,'135 mg');
  p.k0();p.k0();f.drain();
  assert.equal(p.title,'Today 195 mg');
  tap(f,p,0,4,1,4);
  assert.equal(p.title,'Today 195 mg');
  p.onDestroy();
  p=screen(f,clock);
  tap(f,p,0,4);
  assert.equal(p.title,'Filter coffee');
  assert.equal(p.b4,'Favorite −');
  tap(f,p,10,10,7);
  assert.equal(p.title,'Today 60 mg');
  tap(f,p,0);
  p.k0();f.drain('torn',4);
  assert.equal(p.note,'Retry read');
  tap(f,p,0);
  assert.equal(p.title,'Today 60 mg');
});
test('E11 show returns home, numeric focus released on hide, stale events ignored',()=>{
  for(const language of ['ru','zh','en']) {
    const f=fakeFile(),p=screen(f,{now:Date.UTC(2026,0,1,12),language});
    const events=[];
    p.$refs={knob:{rotation:o=>events.push(o.focus)}};
    tap(f,p,6);
    const home=p.title;
    p.swipe({direction:'left'});f.drain();
    tap(f,p,5,1,16);p.turn({value:55});
    assert.equal(p.value,'2');
    p.onHide();p.k5();p.turn({value:51});
    assert.equal(p.value,'2');
    p.onShow();f.drain();
    assert.equal(p.title,home);
    tap(f,p,0,5,16);
    p.onDestroy();
    assert.deepEqual(events,[true,false,true,false]);
  }
});

import {pack,unpack,bytes} from '../../src/storage/records.js';

function beforeFavorite(f,clock) {
  const p=screen(f,clock);
  tap(f,p,6,4,0,5,8,0,11,5,0,9);
  assert.equal(p.b4,'Favorite +');
  return p;
}

test('E11 Favorite native throw and callback codes never expose payloads or fabricate success',()=>{
  for (const [mode,code] of [['throw','F-WA-THROW'],['private','F-WA-FAIL'],['partial','F-VA-DIFF'],['mirror','F-WB-302']]) {
    const f=fakeFile(),clock={now:Date.UTC(2026,0,1,12)};
    const p=beforeFavorite(f,clock);
    const original=new Map(f.files);
    const write=f.file.writeText;
    f.file.writeText=op=>{
      if (mode==='throw') throw Error();
      if (mode==='private') { op.fail('private path','private token');return; }
      if (mode==='mirror' && op.uri.endsWith('_b.json')) { op.fail('private path','302');return; }
      write(op);
    };
    p.k4();
    if (mode==='partial') f.drain('torn',4);
    else {
      // Read both roots, index and tail. Mirror B follows A's write and verification.
      const pending=mode==='mirror'?6:4;
      for(let i=0;i<pending;i++) {f.dispatch();f.reply();}
      f.dispatch(); // Synchronous throw or fail, no queued reply.
      f.drain();
    }
    assert.equal(p.value,code);
    assert.equal(p.note,'Retry read');
    assert.equal(p.title,'Error');
    assert.equal(f.files.get('d0a'),original.get('d0a'));
    if (mode==='throw' || mode==='private') assert.deepEqual(f.files,original);
    f.file.writeText=write;
    tap(f,p,0);
    assert.equal(p.title,'Today 60 mg');
    tap(f,p,0,9);
    if (mode==='mirror') assert.equal(p.b4,'Favorite −');
    else { assert.equal(p.b4,'Favorite +');tap(f,p,4); }
    p.onDestroy();
    const next=screen(f,clock);
    assert.equal(next.title,'Today 60 mg');
    tap(f,next,0);
    assert.equal(next.b0,'80 mg #3');
    assert.deepEqual(unpack(f.files.get('a'),'root').value.favorites,['user-3']);
  }
});

test('E11 Favorite root at 4096 bytes commits and 4097 fails before either mirror is published',()=>{
  for (const target of [4096,4097]) {
    const f=fakeFile(),clock={now:Date.UTC(2026,0,1,12)};
    beforeFavorite(f,clock).onDestroy();
    const {seq,value}=unpack(f.files.get('a'),'root');
    delete value.roll;
    let size=0;
    for (let n=3600;n<4000;n++) {
      value.recipes[0].name='茶'+'x'.repeat(n);
      size=bytes(pack('root',seq+1,{...value,favorites:['user-3']}));
      if (size===target) break;
    }
    assert.equal(size,target);
    const raw=pack('root',seq,value);
    f.files.set('a',raw);f.files.set('b',raw);
    const p=screen(f,clock);
    const old=new Map(f.files);
    tap(f,p,0,9,4);
    if (target===4097) {
      assert.equal(p.value,'F-ROOT-FULL');
      assert.deepEqual(f.files,old);
      tap(f,p,0);
    } else {
      assert.equal(bytes(f.files.get('a')),4096);
      assert.equal(f.files.get('a'),f.files.get('b'));
    }
    assert.equal(p.title,'Today 60 mg');
    assert.equal(f.files.get('d0a'),old.get('d0a'));
  }
});

const reference=JSON.parse(readFileSync('test/fixtures/kinetics.json','utf8'))[0];
test('F07 home, detailed curve and Plan share Python M01, refresh and return without writes',()=>{
  const f=fakeFile(),clock={now:new Date(2026,0,10,12).getTime()};
  const p=screen(f,clock);
  tap(f,p,2,2,0,0,11,3,2,5,11,4,1,7,0,0,11,7,5);
  const five=Math.round(reference.samples.find(s=>s.at===5*HOUR).R);
  assert.equal(p.summary,'≈ Bedtime '+five+' · Budget 0 mg');
  const before=new Map(f.files);
  const n=f.calls.length;
  tap(f,p,11);
  assert.equal(f.calls.length-n,4);
  tap(f,p,10);
  assert.ok(p.note.endsWith('17:00 · Bedtime '+five+' mg'));
  assert.equal(p.value,'0 mg');
  assert.equal(p.b1,'100 mg');
  clock.now+=600000;
  tap(f,p,10);
  assert.equal(p.value,Math.round(reference.samples.find(s=>s.at===600000).R)+' mg');
  clock.now+=5*HOUR-600000;
  tap(f,p,11);
  assert.equal(p.value,five+' mg');
  assert.equal(p.summary,'≈ Bedtime 2 · Budget 100 mg');
  tap(f,p,9);
  assert.equal(p.value,'R '+five+'   M '+five+' mg');
  tap(f,p,4,3);
  assert.equal(p.title,'M · Now');
  tap(f,p,10,10);
  clock.now+=7*HOUR;
  tap(f,p,11);
  assert.equal(p.title,'Today 0 / 200 mg');
  assert.equal(p.value,'20 mg');
  assert.equal(p.summary,'≈ Bedtime 2 · Budget 200 mg');
  assert.deepEqual(f.files,before);
});

test('F07 disabled goals, no schedule, interrupt a second month read for immediate registration',()=>{
  const f=fakeFile(),clock={now:new Date(2026,0,31,23).getTime()};
  const p=screen(f,clock);
  tap(f,p,6,5);
  assert.equal(p.summary,'≈ Bedtime — · Budget — Off');
  clock.now+=2*HOUR;
  tap(f,p,4);
  assert.equal(p.title,'Today 60 mg');
  p.k11();
  while(p.busy) {f.dispatch();f.reply();}
  f.dispatch();
  p.k5();
  assert.equal(p.note,'Saving...');
  f.reply();f.drain();
  assert.equal(p.title,'Today 160 mg');
  assert.equal(p.summary,'≈ Bedtime — · Budget — Off');
  p.onHide();p.onShow();f.drain();
  assert.equal(p.title,'Today 160 mg');
  assert.equal(p.value,'238 mg');
  const other=fakeFile(),q=screen(other,clock);
  tap(other,q,3,2,5,11,7);
  assert.equal(q.summary,'≈ Bedtime — · Budget — Sleep?');
});

test('F07 round home separates intake from residual and preserves one-tap repeat and undo',()=>{
  for (const [language,caption,intake,menu,repeat,undo] of [
    ['en','Est. remaining','Intake today','Menu','Repeat','Undo'],
    ['ru','Остаток сейчас','Выпито сегодня','Меню','Повторить','Отмена'],
    ['zh','当前估算剩余','今日摄入','菜单','重复','撤销']
  ]) {
    const f=fakeFile(),clock={now:new Date(2026,11,15,12).getTime(),language};
    const p=screen(f,clock);
    tap(f,p,2,2,0,0,11,7);
    assert.equal(p.face,'466px');
    assert.equal(p.panel,'0px');
    assert.equal(p.progress,'0px');
    assert.equal(p.b12,menu);
    const empty=new Map(f.files);
    tap(f,p,1,7);
    assert.deepEqual(f.files,empty);
    tap(f,p,12);
    assert.equal(p.face,'0px');
    assert.equal(p.b5,'+100');
    tap(f,p,5);
    assert.equal(p.progress,'144px');
    clock.now+=5*HOUR;
    tap(f,p,12,11);
    assert.equal(p.caption,caption);
    assert.equal(p.intake,intake+' 100 / 200 mg ›');
    assert.equal(p.estimate,'≈ 52 mg');
    assert.equal(p.repeatLabel,repeat);
    assert.equal(p.undoLabel,undo);
    p.k1();p.k1();f.drain();
    assert.equal(p.progress,'288px');
    assert.equal(p.estimate,'≈ 152 mg');
    tap(f,p,7);
    assert.equal(p.progress,'144px');
    assert.equal(p.estimate,'≈ 52 mg');
    const before=new Map(f.files);
    tap(f,p,12);
    p.swipe({direction:'right'});f.drain();
    assert.equal(p.face,'466px');
    tap(f,p,12,12);
    assert.equal(p.face,'466px');
    tap(f,p,12,3,10);
    assert.equal(p.face,'466px');
    tap(f,p,12,10,10);
    assert.equal(p.face,'466px');
    tap(f,p,12,2,10);
    assert.equal(p.face,'466px');
    assert.deepEqual(f.files,before);
    p.onDestroy();
  }
});

test('F07 visible cards, adjacent release, single repeat, undo and persisted display',()=>{
  const f=fakeFile(),clock={now:Date.UTC(2026,0,1,12)};
  let p=screen(f,clock);
  const slot=i=>{p['s'+i]();f.drain();};
  const writes=()=>f.calls.filter(c=>c.write).length;
  tap(f,p,6,12,4);
  assert.equal(p.intake,'Intake today 60 mg ›');
  const before=writes();
  tap(f,p,0);
  p.swipe({direction:'right'});f.drain();
  assert.equal(p.route,'home');
  tap(f,p,1);
  assert.equal(writes(),before);
  clock.now+=301;
  p.k1();p.k1();f.drain();
  assert.equal(p.intake,'Intake today 120 mg ›');
  tap(f,p,7);
  assert.equal(p.intake,'Intake today 60 mg ›');
  tap(f,p,12);
  slot(4);
  assert.equal(p.route,'settings');
  slot(4);
  assert.equal(p.route,'display');
  const initial=p.accent;
  slot(2);
  assert.notEqual(p.accent,initial);
  const accent=p.accent;
  for(const name of ['RU','EN','ZH','EN','RU']) {slot(0);assert.equal(p.value,name);}
  slot(10);
  p.onDestroy();
  p=screen(f,clock);
  assert.equal(p.accent,accent);
  assert.equal(p.intake,'Выпито сегодня 60 mg ›');
  const mark=writes();
  tap(f,p,12);
  slot(2);
  assert.equal(p.route,'history');
  assert.match(p.line5,/Удалить/);
  slot(5);
  assert.equal(p.route,'confirm');
  slot(0);
  slot(8);
  tap(f,p,0);
  p.swipe({direction:'up'});
  assert.match(p.pager,/2 \/ 2/);
  p.swipe({direction:'down'});
  assert.equal(p.pager,'↓  мг/100 мл');
  assert.equal(writes(),mark);
});

test('More ignores swipe releases and accepts one quick dose at the 300 ms boundary',()=>{
  for (const [i,mg] of [60,100,150].entries()) {
    const f=fakeFile(),clock={now:Date.UTC(2026,0,1,12)};
    const p=screen(f,clock);
    tap(f,p,6,12);
    const files=new Map(f.files);
    p.swipe({direction:'up'});
    tap(f,p,i+4);
    clock.now+=299;
    tap(f,p,i+4);
    assert.deepEqual(f.files,files);
    assert.equal(p.route,'more');
    clock.now++;
    p['k'+(i+4)]();
    p['k'+(4+(i+1)%3)]();
    f.drain();
    assert.equal(p.intake,'Intake today '+mg+' mg ›');
    tap(f,p,7);
    assert.equal(p.intake,'Intake today 0 mg ›');
    tap(f,p,12);
    p.swipe({direction:'right'});f.drain();
    assert.equal(p.route,'home');
    const before=new Map(f.files);
    tap(f,p,i+4,1);
    assert.deepEqual(f.files,before);
  }
});

test('P6 paged statistics follow a visible history edit across months and reopen without duplicating awards',()=>{
  const tz = process.env.TZ;
  try {
    process.env.TZ = 'Etc/GMT-2';
    const f = fakeFile();
    const old = Date.UTC(2024,9,15,12);
    run(f.files,1,(db,done)=>add(db,sample(1,old),old,0,old,done));
    for (let i=0;i<6;i++) {
      const day = Date.UTC(2026,0,25+i,10);
      run(f.files,i+2,(db,done)=>add(db,{...sample(db.seq,day),mg:0,lo:0,hi:0},day,120,day,done));
    }
    const awarded = [{type:'regularity',level:7,day:20251116}];
    run(f.files,8,(db,done)=>{ db.root.awards=awarded;done(); });
    let controller;
    const clock = {now:Date.UTC(2026,0,31,21,55),capture:app=>{controller=app;}};
    let p = screen(f,clock);
    tap(f,p,12,4); // More → +60 at Jan 31 23:55 with saved +120.
    const dose = all(f.files).value.find(row=>row.mg===60);
    assert.deepEqual([dose.day,dose.offset],[20260131,120]);
    p.onDestroy();

    process.env.TZ = 'Etc/GMT+5';
    clock.now = Date.UTC(2026,1,1,12);
    p = screen(f,clock);
    const statistics = period=>{
      const mark = f.calls.length;
      let output;
      controller.event(p,'statistics',{period,next:result=>{output=result;},failed:()=>assert.fail('statistics read failed')});
      f.drain();
      assert.ok(output);
      assert.ok(f.calls.slice(mark).every(call=>!call.write && !/^d0[ab]$/.test(call.key)));
      return output;
    };
    assert.deepEqual(all(f.files).value.find(row=>row.id===dose.id),dose);
    let result=statistics('month');
    assert.equal(result.regularity,7);
    assert.deepEqual(result.awarded,awarded);
    assert.equal(statistics('year').stats.current.recordedMg,60);
    assert.equal(result.stats.current.recordedMg,0);

    clock.now = Date.UTC(2026,1,2,12);
    p.onShow();f.drain();
    tap(f,p,12,2,0,0,2,4,1,0); // History → Jan 31 → Details → Edit → Time → Date.
    assert.equal(p.route,'number');
    tap(f,p,2,0,2,6,0,2,0,1,11,6,0); // Feb 1 → OK → OK → Save.
    const moved = all(f.files).value.filter(row=>row.id===dose.id);
    assert.deepEqual(moved.map(row=>[row.day,row.offset,row.mg]),[[20260201,120,60]]);
    const total = day=>run(f.files,null,(db,done)=>daily(db,day,done)).value;
    assert.deepEqual(total(20260131),{mg:0,count:0});
    assert.deepEqual(total(20260201),{mg:60,count:1});
    const afterEdit=new Map(f.files);
    for(let i=0;i<2;i++) {
      p.onDestroy();
      p=screen(f,clock);
      result=statistics('month');
      assert.deepEqual(result.awarded,awarded);
      assert.equal(result.regularity,1);
      const full = all(f.files).value;
      const days = [...new Set(full.map(row=>row.day))].map(day=>({day,entries:1}));
      assert.equal(result.regularity,streaksOnOpen(days,{
        now:clock.now,offset:-300,awarded
      }).active.regularity);
      assert.equal(result.stats.current.recordedMg,60);
      assert.equal(statistics('year').stats.current.recordedMg,60);
      assert.deepEqual(f.files,afterEdit);
    }
    p.onDestroy();
  } finally {
    if (tz===undefined) delete process.env.TZ;
    else process.env.TZ=tz;
  }
});

test('P6 History statistics renders localized results, awards, loading, read error and safe Back',()=>{
  const texts = {
    ru:['Статистика','Неделя','Награды','Загрузка','Ошибка'],
    en:['Statistics','Week','Awards','Loading','Error'],
    zh:['统计','周','成就','加载','错误']
  };
  for (const [language,[title,week,awards,loading,error]] of Object.entries(texts)) {
    const f=fakeFile(),clock={now:Date.UTC(2026,0,14,12),language};
    let p=screen(f,clock);
    tap(f,p,6,12,2);
    assert.equal(p.value,title+' ›');
    let mark=f.calls.length;
    p.k16();
    assert.match(p.note,new RegExp(loading));
    p.s8();f.drain();
    assert.equal(p.route,'history');
    p.k16();f.drain('full',0);
    assert.equal(p.note,error);
    tap(f,p,0); // Retry read, never a record write.
    assert.equal(p.route,'statistics');
    assert.equal(p.value,'—');
    assert.match(p.note,new RegExp(week));
    assert.equal(p.line4,awards+' · —');
    p.swipe({direction:'right'});f.drain();
    assert.equal(p.route,'history');
    assert.ok(f.calls.slice(mark).every(call=>!call.write));

    p.onDestroy();
    let seq=run(f.files,null,(db,done)=>done()).seq;
    for (const [at,mg] of [[Date.UTC(2026,0,5,12),40],[Date.UTC(2026,0,12,12),100]]) {
      run(f.files,++seq,(db,done)=>add(db,{...sample(seq,at),mg,lo:mg,hi:mg},at,0,clock.now,done));
    }
    run(f.files,++seq,(db,done)=>{db.root.awards=[{type:'regularity',level:7}];done();});
    p=screen(f,clock);
    tap(f,p,12,2);
    mark=f.calls.length;
    tap(f,p,16);
    assert.match(p.value,/^50 /);
    assert.match(p.line0,/\+30 /);
    assert.equal(p.line4,awards+' ›');
    tap(f,p,2);
    assert.equal(p.route,'awards');
    assert.match(p.line0,/7$/);
    tap(f,p,10,11,10);
    assert.equal(p.route,'history');
    assert.ok(f.calls.slice(mark).every(call=>!call.write));
    p.onDestroy();
  }
});

test('P6 categories and both tops follow History without writing or merging unidentified drinks',()=>{
  const titles={
    ru:['Категории','Топ по кофеину','Топ по записям'],
    en:['Categories','Top by caffeine','Top by entries'],
    zh:['类别','咖啡因排行','记录数排行']
  };
  const at=Date.UTC(2026,0,12,12);
  for (const [language,[category,topMg,topEntries]] of Object.entries(titles)) {
    const f=fakeFile(),clock={now:Date.UTC(2026,0,14,12),language};
    const p0=screen(f,clock);
    tap(f,p0,6,12,2,16,3);
    assert.equal(p0.value,category);
    p0.onDestroy();
    let seq=run(f.files,null,(db,done)=>done()).seq;
    for (const [id,mg,portion,saved,offset=0] of [
      ['espresso',40,0.5,at,240],['espresso',40,0.5,at],['filter',90,1,at],
      ['manual',60,1,at],['black-tea',300,1,Date.UTC(2026,0,4,12)]
    ]) {
      run(f.files,++seq,(db,done)=>add(db,{
        ...sample(db.seq,saved),name:id,drinkId:id,mg,lo:mg,hi:mg,portion
      },saved,offset,clock.now,done));
    }
    const p=screen(f,clock);
    const before=new Map(f.files);
    tap(f,p,12,2,16,3);
    assert.equal(p.value,category);
    assert.match(p.line0,/170 mg$/);
    assert.match(p.line2,/60 mg$/);
    tap(f,p,11);
    assert.equal(p.value,topMg);
    assert.equal(p.nav1,topEntries+' ›');
    assert.match(p.line0,/90 mg$/);
    assert.match(p.line2,/80 mg$/);
    tap(f,p,11);
    assert.equal(p.value,topEntries);
    assert.match(p.line0,/· 2 /);
    assert.match(p.line2,/· 1 /);
    if(language==='en') assert.match(p.line2,/· 1 entry$/);
    assert.notEqual(p.nav1,category+' ›');
    tap(f,p,11);
    assert.match(p.line0,/00–04 · 0 mg$/);
    assert.match(p.line6,/12–16 · 190 mg$/);
    p.s11();
    assert.match(p.line0,/16–20 · 40 mg$/);
    assert.match(p.line2,/20–24 · 0 mg$/);
    assert.equal(p.nav1,category+' ›');
    tap(f,p,10,11,3);
    assert.equal(p.value,category);
    assert.match(p.line0,/170 mg$/);
    assert.match(p.line4,/300 mg$/);
    tap(f,p,10,10);
    assert.equal(p.route,'history');
    assert.deepEqual(f.files,before);
    p.onDestroy();
  }
});

test('Task shortcuts, settings cancellation and favorite cycling are read-only until explicit +',()=>{
  for (const language of ['ru','en','zh']) {
    const f=fakeFile(),clock={now:Date.UTC(2026,0,14,12),language};
    const p=screen(f,clock);
    const slot=i=>{p['s'+i]();f.drain();};
    tap(f,p,6,0,4,4,0,4,1,4);
    const before=new Map(f.files);
    const color=p.accent;
    assert.ok(p.intake.endsWith('›'));
    tap(f,p,2,16);
    slot(6);
    assert.equal(p.route,'breakdown');
    assert.equal(p.navWidth1,'200px');
    const target=p.nav1;
    slot(9);
    assert.equal(p.value+' ›',target);
    slot(8);slot(8);slot(8);
    assert.equal(p.route,'home');
    tap(f,p,12,3,2,1,0,10);
    assert.equal(p.route,'settings');
    assert.equal(p.accent,color);
    slot(8);
    tap(f,p,0);
    const first=p.line0;
    assert.ok(first.startsWith('+ '));
    assert.notEqual(p.tone0,p.tone1);
    slot(9);
    assert.notEqual(p.line0,first);
    assert.deepEqual(f.files,before);
    slot(0);
    assert.equal(p.value,'90 mg');
    tap(f,p,7);
    assert.equal(p.value,'0 mg');
    p.onDestroy();
  }
});

test('G04 watch stats shows rounded midnight and hides a cancelled circular mean without writes',()=>{
  for (const [first,second,expected] of [[1430,10,'00:00'],[0,720,'—']]) {
    const f=fakeFile(),clock={now:new Date(2026,11,14,0,first).getTime()};
    const p=screen(f,clock);
    tap(f,p,6,12,4);
    clock.now=new Date(2026,11,15,0,second).getTime();
    tap(f,p,12,4);
    clock.now=new Date(2026,11,16,12).getTime();
    const before=new Map(f.files);
    tap(f,p,2,16);
    assert.equal(p.pager,'Time & goal ›');
    p.s11();
    assert.equal(p.line0,'Avg. last drink · '+expected);
    tap(f,p,10,10);
    assert.deepEqual(f.files,before);
    p.onDestroy();
  }
});

test('G03 charts open from history, preserve local midnight and drill from year to selected month',()=>{
  const f=fakeFile(),clock={now:new Date(2026,0,31,23,50).getTime()};
  const later=f.later;
  const clear=f.clear;
  f.later=(fn,ms)=>ms===100?later(fn,ms):0;
  f.clear=id=>{if(id) clear(id);};
  const p=screen(f,clock);
  tap(f,p,6,12,4);
  clock.now=new Date(2026,1,1,0,10).getTime();
  tap(f,p,12,5);
  clock.now=new Date(2026,1,2,12).getTime();
  tap(f,p,12,6);
  const before=new Map(f.files);
  tap(f,p,2,16,11,11,12);
  assert.equal(p.title,'Bars');
  assert.equal(p.note,'202601');
  assert.equal(p.value,'60 mg');
  tap(f,p,11,1);
  assert.equal(p.title,'Line');
  assert.equal(p.note,'202602');
  assert.equal(p.value,'100 mg');
  tap(f,p,12);
  assert.equal(p.note,'20260201');
  assert.equal(p.value,'100 mg');
  assert.equal(p.b1,'');
  tap(f,p,10);
  assert.equal(p.note,'202602');
  tap(f,p,10,10,10);
  assert.deepEqual(f.files,before);
  assert.match(p.intake,/150 mg/);
  p.onDestroy();
});

test('Budget and year statistics preserve their actions with separate pager and footer rows',()=>{
  const f=fakeFile(),clock={now:new Date(2026,11,15,12).getTime()};
  const p=screen(f,clock);
  tap(f,p,6,12,10);
  p.s11();
  assert.equal(p.route,'plan');
  assert.equal(p.row0,'68px');
  assert.equal(p.turnHeight,'60px');
  const before=new Map(f.files);
  p.s11();
  p.s9();
  assert.equal(p.route,'help');
  p.s8();
  tap(f,p,10,2,16,11,11);
  assert.equal(p.route,'statistics');
  assert.equal(p.row3,'54px');
  assert.equal(p.turnHeight,'60px');
  p.s11();
  assert.match(p.line0,/Avg. last drink · —/);
  assert.deepEqual(f.files,before);
  p.onDestroy();
});

import {defaults,saveProfile} from '../../src/storage/settings.js';
import {clearData,edit} from '../../src/storage/journal.js';

test('P6 real slots show 3/4, two empty dates, one unknown midnight, never write on browse',()=>{
  const f=fakeFile(),clock={now:Date.UTC(2026,0,8,12)};
  let seq=0;
  run(f.files,++seq,(db,done)=>{
    saveProfile(db,Date.UTC(2026,0,1,18),{...defaults(),dayGoal:{unit:'mg',value:100}});
    done();
  });
  for (const [day,mg] of [[1,60],[3,100],[4,101],[5,0],[7,50],[8,60]]) {
    const at=Date.UTC(2026,0,day,12);
    run(f.files,++seq,(db,done)=>add(db,{...sample(seq,at),mg,lo:mg,hi:mg},at,0,clock.now,done));
  }
  const p=screen(f,clock);
  const before=new Map(f.files);
  tap(f,p,2,16,11);
  p.s11();
  assert.equal(p.line2,'Within goal ›');
  p.s2();
  assert.equal(p.route,'goalsReport');
  assert.equal(p.value,'75%');
  assert.equal(p.note,'Month · 3 / 4');
  assert.equal(p.line0,'No records · 2');
  assert.equal(p.line2,'Goal unavailable · 1');
  p.s8();
  assert.equal(p.line2,'Within goal ›');
  assert.deepEqual(f.files,before);
  p.onDestroy();
});

test('P6 live registrations earn once after midnight, edit recomputes, clear and reset persist',()=>{
  const f=fakeFile(),clock={now:new Date(2026,0,1,12).getTime()};
  let p=screen(f,clock);
  tap(f,p,2,1,0,0,11,7);
  for(let day=3;day<=9;day++) {
    clock.now=new Date(2026,0,day,12).getTime();
    tap(f,p,12,4);
  }
  const root=()=>run(f.files,null,(db,done)=>done(db.root)).value;
  p.onDestroy();
  p=screen(f,clock);
  assert.deepEqual(root().awards,[]);
  p.onDestroy();
  clock.now=new Date(2026,0,10,0).getTime();
  p=screen(f,clock);
  const earned=['regularity','daily'].map(type=>({type,level:7,day:20260109}));
  assert.deepEqual(root().awards,earned);
  const before=new Map(f.files);
  tap(f,p,2,16,2);
  assert.equal(p.route,'awards');
  assert.equal(p.line0,'Daily · 7');
  assert.equal(p.line2,'Log streak · 7');
  p.onDestroy();
  p=screen(f,clock);
  p.onDestroy();
  assert.deepEqual(f.files,before);
  const row=all(f.files).value[6];
  run(f.files,all(f.files).seq+1,(db,done)=>edit(db,0,row.id,{...row,mg:200,lo:200,hi:200},clock.now,done));
  p=screen(f,clock);
  tap(f,p,2,16,11);
  p.s11();p.s2();
  assert.equal(p.note,'Month · 6 / 7');
  assert.equal(p.line4,'Goal streak · —');
  p.onDestroy();
  assert.deepEqual(root().awards,earned);
  for (const mode of ['history','all']) {
    run(f.files,all(f.files).seq+1,(db,done)=>clearData(db,mode,true,clock.now,0,done));
    p=screen(f,clock);
    assert.deepEqual(root().awards,mode==='all'?[]:earned);
    assert.equal(all(f.files).value.length,0);
    p.onDestroy();
  }
});

test('P6 paged year uses archived relative limits, current mass and saved dates without writing',()=>{
  const f=fakeFile(), day=86400000, start=Date.UTC(2025,0,1,6);
  let seq=0;
  const profile=(at,massKg,value,unit)=>run(f.files,++seq,(db,done)=>{
    saveProfile(db,at,{...defaults(),massKg,dayGoal:{value,unit}});
    done();
  });
  profile(start-2*day,55,1,'mg/kg');
  for(let i=0;i<365;i++) {
    const at=start+i*day;
    run(f.files,++seq,(db,done)=>add(db,sample(seq,at),at,120,at,done));
  }
  for(let n=0;n<65;n++) profile(start+362*day+n,80,79,'mg');
  const clock={now:start+364*day,language:'en'};
  const p=screen(f,clock);
  const mark=f.calls.length;
  tap(f,p,2,16,11,11);
  p.s11();p.s2();
  // Dec 28 midnight may precede the change. The new absolute cap applies
  // on Dec 29 and 30. The prior 361 recorded days now meet 1 mg/kg.
  assert.equal(p.note,'Year · 361 / 363');
  assert.equal(p.line2,'Goal unavailable · 1');
  assert.ok(f.calls.slice(mark).some(c=>c.key==='p0'));
  assert.ok(f.calls.slice(mark).every(c=>!c.write));
  p.onDestroy();
});

test('P6 removing an excess dose after a processed day recalculates without first retroactive issue',()=>{
  const f=fakeFile(),clock={now:new Date(2026,0,1,12).getTime()};
  let p=screen(f,clock);
  tap(f,p,2,1,0,0,11,7);
  for(let day=3;day<=9;day++) {
    clock.now=new Date(2026,0,day,12).getTime();
    tap(f,p,12,4);
  }
  tap(f,p,1);
  p.onDestroy();
  const prior={type:'regularity',level:7,day:20250110};
  run(f.files,all(f.files).seq+1,(db,done)=>{db.root.awards=[prior];done();});
  clock.now=new Date(2026,0,10,12).getTime();
  p=screen(f,clock);
  tap(f,p,2,0,2,5,1);
  assert.equal(all(f.files).value.length,7);
  p.onDestroy();
  for(let i=0;i<2;i++) {
    p=screen(f,clock);
    tap(f,p,2,16,11);
    p.s11();p.s2();
    assert.equal(p.note,'Month · 7 / 7');
    assert.deepEqual(run(f.files,null,(db,done)=>done(db.root.awards)).value,[prior]);
    p.onDestroy();
  }
});

test('P6 UTC ambiguity follows goal value and unit across archives, not profile generations',()=>{
  const at=d=>Date.UTC(2026,0,d,12);
  for (const change of ['same','mass','unit','value','off','revert']) {
    const f=fakeFile(),clock={now:at(10)};
    let seq=0;
    function save(time,dayGoal,massKg=80) {
      run(f.files,++seq,(db,done)=>{
        saveProfile(db,time,{...defaults(),dayGoal,massKg});
        done();
      });
    }
    const original={value:100,unit:'mg'};
    save(at(1),original);
    for(let d=3;d<=9;d++) {
      const mg=d===6?150:60;
      run(f.files,++seq,(db,done)=>add(db,{...sample(seq),mg,lo:mg,hi:mg},at(d),0,at(d),done));
    }
    if(change==='revert') save(at(6)-1,{value:200,unit:'mg'});
    for(let n=0;n<65;n++) {
      const goal=change==='unit'?{value:100,unit:'mg/kg'}:
        change==='value'?{value:200,unit:'mg'}:change==='off'?null:original;
      save(at(6)+n,goal,change==='mass'?70:80);
    }
    const p=screen(f,clock);
    const mark=f.calls.length;
    tap(f,p,2,16,11);p.s11();p.s2();
    const same=change==='same'||change==='mass';
    assert.equal(p.value,same?'85.71%':'100%',change);
    assert.equal(p.note,'Month · '+(same?'6 / 7':change==='off'?'2 / 2':'5 / 5'),change);
    assert.equal(p.line2,'Goal unavailable · '+(same?0:change==='off'?5:2));
    const calls=f.calls.slice(mark);
    assert.ok(calls.every(c=>!c.write));
    assert.ok(calls.filter(c=>/^p\d+$/.test(c.key)).length<10);
    p.onDestroy();
  }
});

test('P6 Repeat during a dispatched read preserves the prior day and replays once without blocking',()=>{
  const f=fakeFile(),clock={now:new Date(2026,0,1,12).getTime()};
  const p=screen(f,clock);
  tap(f,p,2,1,0,0,11,7);
  for (let d=3;d<=9;d++) {
    clock.now=new Date(2026,0,d,12).getTime();
    tap(f,p,12,4);
  }
  p.onDestroy();
  clock.now=new Date(2026,0,10,12).getTime();
  p.onShow();
  while (p.busy) {f.dispatch();f.reply();}
  assert.equal(p.route,'home');
  f.dispatch();
  p.k1();
  assert.equal(p.note,'Saving...');
  f.reply();f.drain();
  assert.equal(p.title,'Today 60 / 100 mg');
  assert.equal(all(f.files).value.length,8);
  p.onDestroy();
  const root=()=>run(f.files,null,(db,done)=>done(db.root)).value;
  assert.deepEqual(root().awards,[]);
  p.onShow();f.drain();
  const earned=['regularity','daily'].map(type=>({type,level:7,day:20260109}));
  assert.deepEqual(root().awards,earned);
  assert.equal(root().pendingDay,20260110);
  const mark=new Map(f.files);
  p.onDestroy();p.onShow();f.drain();
  assert.deepEqual(f.files,mark);
  p.onDestroy();
});

test('P6 interrupted day survives preference saves and today-only Undo, but not a history clear or full reset',()=>{
  for (const mode of ['theme','language','alert','undo','history','all']) {
    const f=fakeFile(),clock={now:new Date(2026,0,1,12).getTime()};
    const p=screen(f,clock);
    const root=()=>run(f.files,null,(db,done)=>done(db.root)).value;
    tap(f,p,2,1,0,0,11,7);
    for(let d=3;d<=9;d++) {
      clock.now=new Date(2026,0,d,12).getTime();
      tap(f,p,12,4);
    }
    const prior={type:'evening',level:7,day:20250101};
    p.onDestroy();
    run(f.files,all(f.files).seq+1,(db,done)=>{db.root.awards=[prior];done();});
    clock.now=new Date(2026,0,10,12).getTime();
    p.onShow();
    while(p.busy) { f.dispatch();f.reply(); }
    f.dispatch();p.k1();f.reply();f.drain();
    const before=root();
    assert.deepEqual([before.pendingFrom,before.pendingDay],[20260109,20260110]);
    const actions={
      theme:[12,3,2,1,4],language:[12,3,2,0,4],alert:[12,3,3,1,2],undo:[7],
      history:[12,3,4,1,1],all:[12,3,4,2,1]
    };
    tap(f,p,...actions[mode]);
    const cleared=mode==='history'||mode==='all';
    const after=root();
    assert.deepEqual([after.pendingFrom,after.pendingDay],cleared?[undefined,undefined]:[20260109,20260110],mode);
    assert.deepEqual(after.awards,mode==='all'?[]:[prior]);
    assert.equal(all(f.files).value.length,cleared?0:mode==='undo'?7:8);
    const expected=cleared?after.awards:[prior,...['regularity','daily'].map(type=>({type,level:7,day:20260109}))];
    for(let d=10;d<=11;d++) {
      p.onDestroy();
      clock.now=new Date(2026,0,d,12).getTime();
      p.onShow();f.drain();
      assert.deepEqual(root().awards,expected,mode);
    }
    p.onDestroy();
  }
});

test('P6 Reload can retire a scanned day only on the exact journal that was scanned',()=>{
  for (const slot of ['a','b']) for (const fault of ['full','torn']) {
    const f=fakeFile(),clock={now:new Date(2026,0,1,12).getTime()};
    const p=screen(f,clock);
    const root=()=>run(f.files,null,(db,done)=>done(db.root)).value;
    tap(f,p,2,1,0,0,11,7,12,4);
    for(let d=3;d<=8;d++) {
      clock.now=new Date(2026,0,d,12).getTime();
      tap(f,p,12,4);
    }
    p.onDestroy();
    clock.now=new Date(2026,0,9,12).getTime();
    p.onShow();f.drain();
    assert.equal(root().pendingDay,20260108);
    assert.deepEqual(root().awards,[]);
    p.k1();
    while(p.busy) {
      f.dispatch();
      const call=f.calls.at(-1);
      if(call.write && call.key===slot) { f.reply(fault);break; }
      f.reply();
    }
    f.drain();
    assert.equal(p.value,(fault==='full'?'W':'V')+slot.toUpperCase()+(fault==='full'?'-302':'-DIFF'));
    const committed=slot==='b';
    const mark=new Map(f.files);
    tap(f,p,0);
    assert.deepEqual(f.files,mark);
    assert.equal(root().pendingDay,committed?20260109:20260108);
    tap(f,p,12,3,2,1,4,12,3,2,2,4);
    assert.equal(root().ui.theme,1);
    assert.equal(root().ui.oz,true);
    assert.equal(root().pendingDay,committed?20260109:undefined);
    assert.equal(all(f.files).value.length,committed?8:7);
    p.onDestroy();
    clock.now=new Date(2026,0,10,12).getTime();
    p.onShow();f.drain();
    const earned=['regularity','daily'].map(type=>({type,level:7,day:20260109}));
    assert.deepEqual(root().awards,committed?earned:[]);
    p.onDestroy();
  }
});
