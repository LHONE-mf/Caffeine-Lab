import {fileQueue} from '../../../src/storage/file-queue.js';
import {transaction} from '../../../src/storage/store.js';
import {check,encode,localDay,pack} from '../../../src/storage/records.js';
import {fits,monthOf} from '../../../src/storage/pages.js';
import {calendarDay,ordinal} from '../../../src/storage/periods.js';
import {clearData} from '../../../src/storage/journal.js';
import {defaults,saveProfile} from '../../../src/storage/settings.js';

function dose(id,at,mg) {
  const offset=-new Date(at).getTimezoneOffset();
  return {id,at,offset,day:localDay(at,offset),mg,lo:mg,hi:mg,portion:1,
    name:mg+' mg',source:'manual',drinkId:'manual',absorptionHalfLifeMinutes:10,eliminationHalfLifeHours:5};
}

function row(end,size,id,edited) {
  const slot=(id-1)%5;
  const day=calendarDay(end-Math.ceil((size-id+1)/5));
  const time=new Date(Math.floor(day/10000),Math.floor(day/100)%100-1,day%100,8+slot*3,30);
  const d=dose(id,time.getTime(),edited?90:slot*20);
  check(d.day===day && time.getHours()===8+slot*3);
  return d;
}

function profile(size,end) {
  const p=defaults();
  p.dayGoal={unit:'mg',value:200};
  const root={profiles:[]};
  saveProfile({root},(end-size/5-1)*86400000,p);
  return root.profiles;
}

function seed(size,end) {
  return (db,done)=>{
    const root=db.root;
    check(!root.count && db.seq>size);
    root.test=['GT6-1',size,end,db.seq];
    root.since=calendarDay(end-size/5);
    root.ui={};
    root.profiles=profile(size,end);
    let id=1;
    function page() {
      if (id>size) {done();return;}
      const rows=[];
      while (id<=size) {
        const d=row(end,size,id,false);
        if (rows.length && monthOf(d)!==monthOf(rows[0])) break;
        rows.push(d);
        if (!fits('d'+root.count,db.seq,rows)) {rows.pop();break;}
        id++;
      }
      db.write(root.count,rows,page);
    }
    page();
  };
}

// A reset accepts only a known baseline or one prescribed mutation sequence.
function inspect(db,done) {
  const r=db.root;
  if (!db.seq) {done(null);return;}
  const t=r.test;
  check(t && t[0]==='GT6-1' && [0,1825,9125].indexOf(t[1])>=0 && r.purge===undefined);
  const size=t[1], end=t[2], initial=t[3];
  check(initial>9125 && db.seq>=initial && r.since===calendarDay(end-size/5));
  check(!r.recipes.length && !(r.archived || []).length && !r.favorites && !r.awards.length);
  check(JSON.stringify(r.ui)==='{}' && JSON.stringify(r.profiles)===JSON.stringify(profile(size,end)));
  let page=0, count=0, total=0, last=0, state='BASE';
  function scan() {
    if (page===r.count) {
      if (count===size-1 && db.seq===initial+2) state='DEL';
      else check(count===size || state==='ADD');
      if (state==='BASE') check(db.seq===initial);
      done({size,end,count,total,last,state});
      return;
    }
    db.read(page++,rows=>{
      for (let i=0;i<rows.length;i++) {
        const d=rows[i];
        count++;
        let expected;
        if (count===size+1 && db.seq===initial+1 && state==='BASE') {
          state='ADD';
          check(d.day===calendarDay(end));
          expected=dose(db.seq,d.at,60);
        } else {
          check(count<=size);
          if (count===size && d.mg===90 && db.seq===initial+1) state='EDIT';
          expected=row(end,size,count,state==='EDIT');
        }
        check(JSON.stringify(encode(d))===JSON.stringify(encode(expected)));
        last=d.id;
        total+=d.mg;
      }
      scan();
    });
  }
  scan();
}

export function fixture(file,later,clear,size,now,finish) {
  const q=fileQueue(file,later,clear,'gt6t_');
  const end=ordinal(localDay(now,-new Date(now).getTimezoneOffset()));
  function then(next) {
    return (error,result,stage)=>{
      if (error || (result && result.recovered)) finish(stage || 'BLOCK');
      else next(result);
    };
  }
  function verify(next) {
    transaction(q,null,inspect,then(next));
  }
  function write(seq) {
    transaction(q,seq,seed(size,end),then(()=>verify(result=>{
      const v=result.value;
      if (!v || v.size!==size || v.state!=='BASE' || v.end!==end) finish('BLOCK');
      else finish(null,v);
    })));
  }
  verify(result=>{
    if (size===null) {
      if (result.value && result.value.end!==end) finish('STALE');
      else finish(null,result.value);
      return;
    }
    if ([0,1825,9125].indexOf(size)<0) {finish('BLOCK');return;}
    if (result.value) {
      transaction(q,result.seq+1,(db,done)=>clearData(db,'all',true,now,0,done),
        then(()=>write(result.seq+2)));
      return;
    }
    // Reserve IDs 1..9125 before the first bulk transaction. Never repair
    // missing or mismatched roots, or adopt an interrupted installation.
    q.run((io,done)=>{
      const keys=['started','a','b','i0a','i0b'];
      function empty() {
        if (keys.length) {io.read(keys.pop(),v=>{check(v===null);empty();});return;}
        const raw=pack('root',10000,{schema:2,count:0,blocks:[],profiles:[],awards:[],recipes:[],since:null});
        io.write('started','1',()=>io.write('a',raw,()=>io.write('b',raw,done)));
      }
      empty();
    },then(()=>write(10001)));
  });
  return q.cancel;
}
