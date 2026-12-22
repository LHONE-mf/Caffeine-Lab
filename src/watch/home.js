import {repeat,undo,add} from '../storage/journal.js';
import {goalLimit} from '../budget.js';
import {storedDose} from '../dose.js';

export function manual(mg,limits) {
  return Object.assign(storedDose(mg,limits),{name:Math.round(mg)+' mg',source:'manual',portion:1,drinkId:'manual'});
}
export function homeScreen(u) {
  const {draw,t}=u;
  u.register=fields=>u.write((db,done,now,offset)=>add(db,fields,now,offset,now,done));
  u.undo=()=>u.write(undo);
  u.home=(message,menu=false)=>{
    const s=u.summary,p=u.profile;
    const limit=goalLimit(p.dayGoal,p.massKg,false).mg;
    const over=limit && s.today>limit;
    const unit=p.massKg && u.prefs.unit || 'mg';
    const value=unit==='mg/L'?u.systemic/(p.massKg*p.vdLitresPerKg):
      unit==='mg/kg'?s.remaining/p.massKg:s.remaining;
    const scale=unit==='mg'?1:100;
    const amount=value>0 && value<1/scale?'<'+(1/scale):Math.round(value*scale)/scale;
    const total=' '+s.today+(limit?' / '+Math.round(limit*100)/100:'')+' mg';
    const has=u.hasRecords;
    const quick=mg=>['+'+mg,()=>u.register(manual(mg))];
    const note=(message || (menu?t('menu'):null) || (unit==='mg/L'?'M / V':t('left')))+(over?(u.prefs.silent?' !':' · '+t('above')):'');
    const duration=s.minutes===null?'>48h':Math.floor(s.minutes/60)+':'+('0'+s.minutes%60).slice(-2);
    draw(menu?'more':'home',t('today')+total,amount+' '+unit,note,[
      [t('add')+' ›',u.add],has?[t('repeat'),()=>u.write((db,done,now,offset)=>repeat(db,now,offset,done))]:[t('empty')],
      [t('history')+' · '+t('stats'),u.history],[t('settings'),u.settings],
      quick(60),quick(100),quick(150),has?[t('undo'),u.undo]:null,
      ['25 mg · '+duration,u.reload],[t('graph'),u.forecast]
    ],menu?u.reload:null,[[t('plan'),u.openPlan],[t('reload'),u.reload],
      menu?[t('back'),u.reload]:[t('menu'),()=>u.home(null,true)]]);
    u.readout(unit,total,limit,(message || over)?note:'');
    if (u.dashboard) u.dashboard(limit,menu);
  };
  u.main=key=>key==='home'?u.reload():u[key]();
}
