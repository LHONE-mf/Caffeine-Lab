import {removeRecord,removeDay} from '../storage/journal.js';
import {clock,stamp,instant} from './time.js';

function compare(a,b) { return b.at-a.at || b.id-a.id; }

// A late backfill can be in any page. Keep only a window of three winners.
export function windowOf(db,day,cursor,direction,done) {
  let index=db.root.count;
  const rows=[];
  let more=false;
  function scan() {
    if (!index) {
      if (direction<0) rows.reverse();
      done({rows,older:direction>0?more:true,newer:direction<0?more:!!cursor});
      return;
    }
    const page=--index;
    db.info(page,meta=>{
      if (meta[0]!==Math.floor(day/100)) { scan();return; }
      db.read(page,part=>{
        for (let k=0;k<part.length;k++) {
          const d=part[k];
          if (d.day!==day || (cursor && direction*compare(d,cursor)<=0)) continue;
          rows.push(Object.assign({page},d));
          rows.sort((a,b)=>direction*compare(a,b));
          if (rows.length>3) { rows.pop();more=true; }
        }
        scan();
      });
    });
  }
  scan();
}
export function historyScreen(u) {
  const {draw,t,number}=u;
  u.history=()=>{
    const now=u.now();
    let day=clock(now,-new Date(now).getTimezoneOffset()).day;
    function open(cursor,direction) {
      u.read((db,done)=>windowOf(db,day,cursor,direction,done),show);
    }
    function start() { open(null,1); }
    function change(delta) {
      const ms=instant({day,hour:0,minute:0,offset:0});
      day=clock(ms+delta*86400000,0).day;
      start();
    }
    function show(result) {
      const rows=result.rows;
      function detail(row) {
        const c=clock(row.at,row.offset);
        const bounds=(row.lo===null?'?':row.lo)+'–'+(row.hi===null?'?':row.hi);
        const view=()=>detail(row);
        draw('detail',row.name,row.mg+' mg',stamp(c),[
          ['× '+row.portion],[bounds+' mg'],['UTC '+row.offset],[row.source],
          [t('edit'),()=>u.prepare(row,view,row)],
          [t('remove'),()=>u.confirm(row.name,()=>u.write((db,done)=>removeRecord(db,row.page,row.id,done)),view)]
        ],()=>show(result));
      }
      const buttons=[[t('prev')+' −1',()=>change(-1)],[t('more')+' +1',()=>change(1)]];
      for (let k=0;k<rows.length;k++) {
        const row=rows[k];
        buttons.push([stamp(clock(row.at,row.offset)).slice(-5)+' · '+row.mg,()=>detail(row)],
          [row.name,()=>detail(row)]);
      }
      buttons.push([t('editDay'),()=>number(t('date'),day,1,n=>{
        instant({day:n,hour:0,minute:0,offset:0});day=n;start();
      },()=>show(result))]);
      if (rows.length) buttons.push([t('deleteDay'),()=>u.confirm(String(day),
        ()=>u.write((db,done)=>removeDay(db,day,true,done)),()=>show(result))]);
      u.historyStats=()=>u.openStats(()=>show(result));
      draw('history',t('history'),t('stats')+' ›',day+(rows.length?'':' · '+t('empty')),buttons,u.reload,
        [null,result.newer?['↑',()=>open(rows[0],-1)]:u.hasRecords?[t('undo'),u.undo]:null,
          result.older?['↓',()=>open(rows[rows.length-1],1)]:null]);
    }
    start();
  };
}
