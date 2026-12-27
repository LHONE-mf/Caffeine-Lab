import test from 'node:test';
import assert from 'node:assert/strict';
import { goalLimit } from '../src/budget.js';
import { projection } from '../src/forecast/plan.js';
import { remainingRange } from '../src/range.js';
import { add, removeRecord } from '../src/storage/journal.js';
import { calendarDay, ordinal } from '../src/storage/periods.js';
import { localDay } from '../src/storage/records.js';
import { defaults, profileAt, saveProfile } from '../src/storage/settings.js';
import { all, run, sample } from '../tools/journal-host.js';
import { streaksOnOpen } from './streaks.js';

const hour = 3600000;
const midnight = Date.UTC(2026,0,5); // Monday
const open = midnight+24*hour;
const goal = {value:55,unit:'mg'};
const profile = {...defaults(),sleepGoal:goal,sleep:[1380,null,null,null,null,null,null]};

function journal(p=profile,at=midnight+18*hour,mg=100,offset=0) {
  const files = new Map();
  run(files,1,(db,done)=>{
    saveProfile(db,midnight-24*hour,p);
    add(db,{...sample(1,at),mg,lo:mg,hi:mg},at,offset,at,done);
  });
  return files;
}

// Only the fixture can attest one unambiguous weekly sleep, no override,
// complete observation and a fixed zone. Schema 2 provides no such evidence.
function evening(files,day,evidence,now=open) {
  if (evidence?.complete!==true || evidence.once!==null ||
      !Number.isInteger(evidence.fixedOffset) || !Number.isSafeInteger(evidence.sleepAt)) return null;
  const {sleepAt,fixedOffset} = evidence;
  if (localDay(sleepAt,fixedOffset)!==day || localDay(now,fixedOffset)<=day) return null;
  const wall = new Date(sleepAt+fixedOffset*60000);
  const result = run(files,null,(db,done)=>{
    db.lookup(sleepAt,p=>{
      const minute = p.sleep[(wall.getUTCDay()+6)%7];
      if (minute===null || minute!==wall.getUTCHours()*60+wall.getUTCMinutes() ||
          sleepAt%60000!==0 || !p.sleepGoal) return done(null);
      const mass = profileAt(db.root,now).massKg;
      if (p.sleepGoal.unit==='mg/kg' && p.massKg===null) return done(null);
      const limitMg = goalLimit(p.sleepGoal,mass,true).mg;
      if (limitMg===undefined) return done(null);
      let page=0, entries=0, mg=0;
      function read() {
        if (page===db.root.count) return done(entries ? {day,entries,evening:{mg,limitMg}} : null);
        db.read(page++,rows=>{
          for (const row of rows) {
            if (row.at>now || row.offset!==fixedOffset) return done(null);
            if (row.day===day) entries++;
          }
          mg+=remainingRange(rows,sleepAt).mg;
          read();
        });
      }
      read();
    });
  });
  return result.recovered ? null : result.value;
}

const monday = 20260105;
const known = {complete:true,once:null,fixedOffset:0,sleepAt:midnight+23*hour};

test('G05 identical journal and profile allow opposite Q6 outcomes after travel or a one-off plan',()=>{
  const files = journal();
  const saved = new Map(files);
  const rows = all(files).value;
  const tz = process.env.TZ;
  try {
    function meets(zone,once) {
      process.env.TZ=zone;
      const {range}=projection(rows,rows[0].at,profile,once,false);
      return range.mg<=goal.value;
    }
    assert.equal(meets('UTC',null),true);
    assert.equal(meets('Europe/Athens',null),false);
    assert.equal(meets('UTC',21*60),false);
  } finally {
    if (tz===undefined) delete process.env.TZ;
    else process.env.TZ=tz;
  }
  assert.equal(evening(files,monday),null);
  assert.deepEqual(files,saved);
});

test('G05 archived goal at sleep, saved kinetics and unrounded R survive subsequent schedule changes',()=>{
  const files = journal();
  run(files,2,(db,done)=>{
    saveProfile(db,midnight+19*hour,{...profile,eliminationHalfLifeHours:24,sleepGoal:{...goal,value:51.7}});
    for (let i=0;i<40;i++) saveProfile(db,known.sleepAt+1+i,defaults());
    done();
  });
  assert.ok(files.has('p0'));
  const saved = new Map(files);
  const fact = evening(files,monday,known);
  assert.ok(Math.abs(fact.evening.mg-51.724137928)<1e-8);
  assert.equal(fact.evening.limitMg,51.7);
  assert.equal(streaksOnOpen([fact],{now:open,offset:0,awarded:[]}).active.evening,0);
  assert.deepEqual(files,saved);
  files.delete('p0');
  assert.throws(()=>evening(files,monday,known),/Damaged settings/);
});

test('G05 local Monday midnight includes Sunday carry and dose at sleep, excludes later intake',()=>{
  const offset=120;
  const sleepAt=midnight-2*hour;
  const files=journal({...profile,sleep:[0,null,null,null,null,null,null]},sleepAt-5*hour,100,offset);
  const proof={...known,sleepAt,fixedOffset:offset};
  assert.equal(evening(files,monday,proof),null);
  for (const [seq,at] of [[2,sleepAt],[3,sleepAt+1]]) {
    run(files,seq,(db,done)=>add(db,sample(seq,at),at,offset,at,done));
  }
  const fact=evening(files,monday,proof);
  assert.equal(fact.entries,2);
  assert.ok(Math.abs(fact.evening.mg-131.724137928)<1e-8);
  assert.equal(evening(files,monday,proof,sleepAt+24*hour-1),null);
});

test('G05 incomplete, conflicting or missing evidence cannot establish an evening',()=>{
  const files=journal();
  for (const patch of [{complete:false},{once:1260},{once:undefined},{fixedOffset:null},
    {fixedOffset:60,sleepAt:known.sleepAt-hour},{sleepAt:null},{sleepAt:midnight+22*hour}]) {
    assert.equal(evening(files,monday,{...known,...patch}),null);
  }
  for (const patch of [{sleep:defaults().sleep},{sleepGoal:null},{sleepGoal:{value:1,unit:'mg/kg'}}]) {
    assert.equal(evening(journal({...profile,...patch}),monday,known),null);
  }
  assert.equal(evening(files,monday,known,midnight-1),null);
});

test('G05 historical mg/kg uses current mass only for conversion, removal disables it',()=>{
  const files=journal({...profile,massKg:40,sleepGoal:{value:1,unit:'mg/kg'}});
  for (const [seq,massKg] of [[2,60],[3,null]]) {
    run(files,seq,(db,done)=>{saveProfile(db,open,{...defaults(),massKg});done();});
    const fact=evening(files,monday,known);
    if (massKg===null) assert.equal(fact,null);
    else assert.equal(fact.evening.limitMg,60);
  }
});

test('G06 a real zero counts, deleting it removes the fact without changing earned keys',()=>{
  const files=journal(profile,midnight+12*hour,0);
  assert.deepEqual(evening(files,monday,known),{day:monday,entries:1,evening:{mg:0,limitMg:55}});
  const previous=Array.from({length:6},(_,i)=>({
    day:calendarDay(ordinal(monday)-6+i),entries:1,evening:{mg:0,limitMg:55}
  }));
  function awards(now,awarded) {
    const last=evening(files,monday,known,now);
    return streaksOnOpen(last ? [...previous,last] : previous,{now,offset:0,awarded})
      .newAwards.filter(a=>a.type==='evening');
  }
  const award={type:'evening',level:7,day:monday};
  assert.deepEqual(awards(open-1,[]),[]);
  assert.deepEqual(awards(open,[]),[award]);
  run(files,2,(db,done)=>{db.root.awards.push(award);done();});
  const issued=run(files,null,(db,done)=>done(db.root.awards)).value;
  assert.deepEqual(awards(open,issued),[]);
  run(files,3,(db,done)=>{db.today=20260106;removeRecord(db,0,1,done);});
  assert.equal(evening(files,monday,known),null);
  assert.deepEqual(run(files,null,(db,done)=>done(db.root.awards)).value,[award]);
});

test('G05 a DST gap or fold cannot supply a fixed offset for the day',()=>{
  const local=new Intl.DateTimeFormat('en-GB',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit'});
  // New York Sundays, 02:30 skipped in March and 01:30 repeated in November.
  for (const [month,date,minute,before,after] of [[2,8,150,-300,-240],[10,1,90,-240,-300]]) {
    const start=Date.UTC(2026,month,date)-before*60000;
    const end=Date.UTC(2026,month,date+1)-after*60000;
    const sleep=[null,null,null,null,null,null,minute];
    const files=journal({...profile,sleep},start,0,before);
    const fixedOffset=end-start===24*hour ? before : null;
    const times=[];
    for (const offset of [before,after]) {
      const sleepAt=Date.UTC(2026,month,date)+(minute-offset)*60000;
      times.push(local.format(sleepAt));
      assert.equal(evening(files,localDay(start,before),{...known,fixedOffset,sleepAt},end),null);
    }
    assert.deepEqual(times,month===2 ? ['03:30','01:30'] : ['01:30','01:30']);
  }
});

test('G06 inconsistent mirrors and missing pages never yield a successful comparison',()=>{
  const files=journal();
  const torn=new Map(files);
  torn.delete('b');
  assert.equal(evening(torn,monday,known),null);
  files.delete('d0a');
  files.delete('d0b');
  assert.throws(()=>evening(files,monday,known),/Damaged d0/);
});

test('G05 a forecast and a journal write exactly at its time cannot prove a unique bedtime',()=>{
  const at=midnight+15*hour;
  const files=journal({...profile,sleep:[1200,null,null,null,null,null,null]},at);
  const rows=all(files).value;
  const p=run(files,null,(db,done)=>db.lookup(at,done)).value;
  const tz=process.env.TZ;
  let sleepAt;
  try {
    process.env.TZ='UTC';
    sleepAt=projection(rows,at,p,null,false).sleepAt;
  } finally {
    if (tz===undefined) delete process.env.TZ;
    else process.env.TZ=tz;
  }
  assert.equal(sleepAt,midnight+20*hour);

  // Only the test knows when the watch visits UTC+1. The two possible
  // UTC instants for Monday 20:00 are 19:00 and 20:00.
  function trace(from,to,writeAt) {
    const copy=new Map(files);
    const offset=t=>t>=from && t<to ? 60 : 0;
    const matches=[sleepAt-hour,sleepAt].filter(t=>t+offset(t)*60000===sleepAt);
    const zero={...sample(2,writeAt),mg:0,lo:0,hi:0};
    run(copy,2,(db,done)=>add(db,zero,writeAt,offset(writeAt),writeAt,done));
    return {copy,matches};
  }
  const ordinary=trace(0,0,sleepAt);
  const repeat=trace(sleepAt-1.5*hour,sleepAt-0.5*hour,sleepAt);
  assert.deepEqual(ordinary.matches,[sleepAt]);
  assert.deepEqual(repeat.matches,[sleepAt-hour,sleepAt]);
  assert.deepEqual(repeat.copy,ordinary.copy);
  assert.deepEqual(repeat.matches.map(t=>remainingRange(rows,t).mg<=p.sleepGoal.value),[false,true]);
  assert.equal(evening(repeat.copy,monday),null);

  const gap=trace(sleepAt-0.5*hour,sleepAt+0.5*hour,sleepAt+hour);
  assert.deepEqual(gap.matches,[]);
  assert.deepEqual(gap.copy,trace(0,0,sleepAt+hour).copy);
  assert.equal(evening(gap.copy,monday),null);
});
