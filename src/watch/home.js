import {repeat,undo,add} from '../storage/journal.js';
import {storedDose} from '../dose.js';

export function manual(mg,limits) {
  return Object.assign(storedDose(mg,limits),{name:Math.round(mg)+' mg',source:'manual',portion:1,drinkId:'manual'});
}
export function homeScreen(u) {
  const {draw,t}=u;
  u.register=fields=>u.write((db,done,now,offset)=>add(db,fields,now,offset,now,done));
  u.undo=()=>u.write(undo);
  u.home=message=>{
    const s=u.summary,p=u.profile;
    const g=p.dayGoal;
    const limit=g && (g.unit==='mg'?g.value:p.massKg?g.value*p.massKg:null);
    const over=limit && s.today>limit;
    const amount=s.remaining>0 && s.remaining<1?'<1':Math.round(s.remaining);
    const today=t('today')+' '+s.today+(limit?' / '+Math.round(limit*100)/100:'')+' mg';
    const has=u.hasRecords;
    const quick=mg=>['+'+mg,()=>u.register(manual(mg))];
    const note=(message || t('left'))+(over?' · '+t('above'):'');
    draw('home',today,amount+' mg',note,[
      [t('add'),u.add],has?[t('repeat'),()=>u.write((db,done,now,offset)=>repeat(db,now,offset,done))]:[t('empty')],
      [t('history'),u.history],[t('settings'),u.settings],
      quick(60),quick(100),quick(150),has?[t('undo'),u.undo]:null,
      [t('reload'),u.reload],[t('later')]
    ]);
  };
  u.main=key=>key==='home'?u.reload():u[key]();
}
