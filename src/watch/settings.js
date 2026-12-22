import {clearData,resetProfile} from '../storage/journal.js';
import {validateProfile} from '../profile.js';

export function settingsScreen(u,form) {
  const {draw,t,number}=u;
  u.settings=()=>{
    const p=JSON.parse(JSON.stringify(u.profile));
    const original=u.prefs;
    const prefs=Object.assign({},original);
    u.prefs=prefs;
    function cancel() {
      u.prefs=original;
      u.apply();
      u.settings();
    }
    function save() { u.savePrefs(null); }
    function saveValues() { validateProfile(p);u.savePrefs(p); }
    function menu() {
      draw('settings',t('settings'),'Caffeine Lab',t('model'),[
        [t('profile'),profile],[t('goal'),goals],[t('display'),display],
        [t('alert'),alerts],[t('data'),data]
      ],u.reload);
    }
    function parameter(key,title,step) {
      return [title+' '+p[key],()=>number(title,p[key],step,n=>{
        const candidate=Object.assign({},p);
        candidate[key]=n;
        validateProfile(candidate);
        p[key]=n;
        profile();
      },profile)];
    }
    function profile() {
      const a='absorptionHalfLifeMinutes',e='eliminationHalfLifeHours';
      function preset(key,values) {
        return [values.join('/'),()=>{p[key]=values[(values.indexOf(p[key])+1)%3];profile();}];
      }
      draw('profile',t('profile'),t('mass'),t('futureOnly'),[
        form.mass(p,profile),[prefs.lb?'lb':'kg',()=>{prefs.lb=!prefs.lb;profile();}],
        parameter(a,t('absorption'),1),preset(a,[3,10,20]),
        parameter(e,t('elimination'),0.5),preset(e,[3,5,8]),
        parameter('vdLitresPerKg','L/kg',0.05),[t('clear')+' kg',()=>{p.massKg=null;profile();}],
        [t('done'),saveValues]
      ],u.settings);
    }
    function schedule() {
      const keys=[form.bedtime(p,-1,schedule)];
      for(let i=0;i<7;i++) keys.push(form.bedtime(p,i,schedule));
      keys.push([t('clear'),()=>{p.sleep=[null,null,null,null,null,null,null];schedule();}],[t('done'),goals]);
      draw('schedule',t('sleep'),'HHMM','',keys,goals);
    }
    function unit(key) {
      const current=p[key]?p[key].unit:'mg';
      if (!p.massKg) return current==='mg'?[current]:[t('off'),()=>{p[key]=null;goals();}];
      return [current,()=>{
        const next=current==='mg'?'mg/kg':'mg';
        number(next,null,next==='mg'?1:0.01,n=>{
          if (n<=0 || (key==='sleepGoal' && next==='mg' && n<1)) throw Error('Goal');
          p[key]={unit:next,value:n};goals();
        },goals);
      }];
    }
    function goals() {
      draw('goals',t('goal'),t('limit'),'0 = '+t('off'),[
        form.goal(p,'dayGoal',goals),unit('dayGoal'),form.goal(p,'sleepGoal',goals),unit('sleepGoal'),
        [t('sleep'),schedule],[t('done'),saveValues]
      ],u.settings);
    }
    function display() {
      draw('display',t('display'),u.lang.toUpperCase(),t('theme')+' '+((prefs.theme || 0)+1)+'/5',[
        form.languageButton(display),[t('theme'),()=>form.cycle('theme',[0,1,2,3,4],display)],
        [prefs.oz?'US fl oz':'ml',()=>{prefs.oz=!prefs.oz;display();}],
        p.massKg?[prefs.unit || 'mg',()=>form.cycle('unit',['mg','mg/kg','mg/L'],display)]:null,
        [t('done'),save]
      ],cancel);
    }
    function alerts() {
      function toggle(name,key) {
        return [t(name)+' '+t(prefs[key]?'off':'on'),()=>{prefs[key]=!prefs[key];alerts();}];
      }
      draw('alerts',t('alert'),t('visual'),t('vibrate'),[
        toggle('visual','silent'),toggle('vibrate','noHaptics'),[t('done'),save]
      ],cancel);
    }
    function data() {
      function erase(mode) {
        const name=t(mode);
        return [name,()=>u.confirm(name,()=>u.write((db,done,now,offset)=>{
          if (mode==='profile') {resetProfile(db,now,true,done);return;}
          if (mode==='all') delete db.root.ui;
          clearData(db,mode,true,now,offset,()=>{
            if (mode==='all') db.root.since=null;
            done();
          });
        }),data)];
      }
      draw('data',t('loss'),t('reset'),t('loss2'),[erase('profile'),erase('history'),erase('all')],u.settings);
    }
    menu();
  };
}
