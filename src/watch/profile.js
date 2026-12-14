import {convertMass} from '../profile.js';
import {languages} from './labels.js';

export function profileControls(u) {
  const {t,draw,number}=u;
  function cycle(key,values,back) {
    const index=values.indexOf(u.prefs[key]===undefined?values[0]:u.prefs[key]);
    u.prefs[key]=values[(index+1)%values.length];
    u.apply();
    back();
  }
  function languageButton(back) {
    return [t('lang')+' '+(u.prefs.lang || 'auto'),()=>cycle('lang',languages,back)];
  }
  function mass(p,back) {
    const unit=u.prefs.lb?'lb':'kg';
    const value=p.massKg===null?null:Math.round(convertMass(p.massKg,'kg',unit)*100)/100;
    return [t('mass')+' '+(value || '—')+unit,()=>number(unit,value,1,n=>{
      p.massKg=n===0?null:convertMass(n,unit,'kg');back();
    },back)];
  }
  function goal(p,key,back) {
    const g=p[key], unit=g?g.unit:'mg';
    const title=t(key==='dayGoal'?'day':'sleep');
    return [title+' '+(g?g.value:'—'),()=>number(title+' '+unit,g?g.value:null,unit==='mg'?1:0.01,n=>{
      if (n<0 || (key==='sleepGoal' && unit==='mg' && n>0 && n<1)) throw Error('Goal');
      p[key]=n?{unit,value:n}:null;
      back();
    },back)];
  }
  function bedtime(p,day,back) {
    const value=p.sleep[day<0?0:day];
    const clock=value===null?'—':Math.floor(value/60)+':'+('0'+value%60).slice(-2);
    const name=day<0?t('all'):t('weekdays').split(' ')[day];
    return [name+' '+clock,()=>number('HHMM',null,1,n=>{
      if (Math.floor(n)!==n || n<0 || n>2359 || n%100>=60) throw Error('Time');
      const v=Math.floor(n/100)*60+n%100;
      for(let i=0;i<7;i++) if (day<0 || day===i) p.sleep[i]=v;
      back();
    },back)];
  }
  u.setup=()=>{
    const p=u.profile;
    function view() {
      draw('setup','Caffeine Lab',t('setup'),t('warning'),[
        languageButton(view),mass(p,view),goal(p,'dayGoal',view),goal(p,'sleepGoal',view),
        bedtime(p,-1,view),[t('units'),()=>{u.prefs.lb=!u.prefs.lb;view();}],
        [t('skip'),()=>{u.prefs={};u.savePrefs(null);}],
        [t('done'),()=>u.savePrefs(p)]
      ]);
    }
    view();
  };
  return {cycle,languageButton,mass,goal,bedtime};
}
