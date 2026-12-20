import test from 'node:test';
import assert from 'node:assert/strict';
import { goalAndCategories } from './goal-categories.js';
import { localDay } from '../src/storage/records.js';
import { defaults, profileAt, saveProfile } from '../src/storage/settings.js';

const mg = value=>({value,unit:'mg'});
const perKg = value=>({value,unit:'mg/kg'});
const options = Object.freeze({now:Date.parse('2026-12-08T12:00Z'),offset:0,since:20261201,period:'month'});
const record = (stamp, mg, drinkId='manual', source='manual', offset=0, portion=1)=>{
  const at=Date.parse(stamp);
  return Object.freeze({at,day:localDay(at,offset),offset,mg,drinkId,source,portion});
};

test('G02 Q5: 3/4, two empty days, one recorded day without a goal',()=>{
  const rows = Object.freeze([
    record('2026-12-01T10:00Z',100,'espresso','reference',0,1.25),
    record('2026-12-02T10:00Z',0,'user-1','raw',0,0.5),
    record('2026-12-02T11:00Z',0,'raw-espresso','manual'),
    record('2026-12-03T10:00Z',55,'black-tea','reference'),
    record('2026-12-03T12:00Z',46,'diet-us','manufacturer'),
    record('2026-12-04T10:00Z',50,'user-2'),
    record('2026-12-05T10:00Z',10,'plain','reference'),
    record('2026-12-08T10:00Z',1,'espresso','reference')
  ]);
  const result = goalAndCategories(rows,options,{massKg:70,goalAtDayEnd:day=>day===20261205 ? null : mg(100)});
  assert.deepEqual(result.goal,{withinDays:3,eligibleDays:4,emptyDays:2,noGoalDays:1,percent:75});
  assert.deepEqual(result.categories,[
    {category:'coffee',recordedMg:100,entries:3},
    {category:'tea',recordedMg:55,entries:1},
    {category:'cola',recordedMg:46,entries:1},
    {category:null,recordedMg:50,entries:1},
    {category:'other',recordedMg:10,entries:1}
  ]);
});

test('G02 selects the last historical goal on a known local day and uses current mass',()=>{
  const rows = [
    record('2026-12-02T04:30Z',121,'manual','manual',-300), // saved Dec 1
    record('2026-12-02T15:00Z',80,'manual','manual',-300)
  ];
  const db = {root:{profiles:[]}};
  const save = (stamp,dayGoal,massKg)=>saveProfile(db,Date.parse(stamp),{...defaults(),dayGoal,massKg});
  save('2026-12-01T05:00Z',mg(50),100);
  save('2026-12-02T04:45Z',perKg(2),100); // after last intake, before local midnight
  save('2026-12-02T05:00Z',mg(80),55);    // next local day
  save('2026-12-03T05:00Z',mg(10),55);    // following local day
  const ends = new Map([[20261201,Date.parse('2026-12-02T05:00Z')],
    [20261202,Date.parse('2026-12-03T05:00Z')]]);
  const goalAtDayEnd = day=>profileAt(db.root,ends.get(day)-1).dayGoal;
  assert.equal(goalAndCategories(rows,options,{massKg:60,goalAtDayEnd}).goal.percent,50);
  assert.equal(goalAndCategories(rows,options,{massKg:61,goalAtDayEnd}).goal.percent,100);
  assert.deepEqual(goalAndCategories(rows,options,{massKg:null,goalAtDayEnd}).goal,
    {withinDays:1,eligibleDays:1,emptyDays:5,noGoalDays:1,percent:100});
});

test('G02 missing history or mass leaves the denominator genuinely empty',()=>{
  const rows = [record('2026-12-06T09:00Z',0),record('2026-12-08T10:00Z',60)];
  for (const historical of [null,undefined,perKg(2)]) {
    const result = goalAndCategories(rows,{...options,since:20261207},{
      massKg:null,goalAtDayEnd:day=>{assert.equal(day,20261206);return historical;}
    });
    assert.deepEqual(result,{
      goal:{withinDays:0,eligibleDays:0,emptyDays:1,noGoalDays:1,percent:null},
      categories:[{category:null,recordedMg:0,entries:1}]
    });
  }
  assert.deepEqual(goalAndCategories(rows.slice(1),{...options,since:20261208},{
    massKg:70,goalAtDayEnd:()=>assert.fail('Unfinished day')
  }),{goal:{withinDays:0,eligibleDays:0,emptyDays:0,noGoalDays:0,percent:null},categories:[]});
});
