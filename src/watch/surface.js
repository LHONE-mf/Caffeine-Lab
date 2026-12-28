import {layouts} from './cards.js';
import {frames,paint,horizontal} from './planning/plot.js';
import {crown,swipeTarget} from './navigation.js';
import {language,themes,label} from './labels.js';

export function surface(page,system) {
  const knob=crown();
  let actions=[], back, rotate, focused=false;
  const u={layouts,frames,paint,horizontal,page,system,prefs:{},lang:'en',live:true};
  function t(key) { return label(u.lang,key); }
  function apply() {
    u.lang=language(u.prefs.lang,u.system);
    page.accent=themes[u.prefs.theme || 0];
    page.bg='#080a0d';
  }
  u.readout=(unit,total,limit,status)=>{
    page.caption=t(unit==='mg/L'?'concentration':'estimate');
    page.estimate='≈ '+page.value;
    page.readout=page.value.length>10?'32px':page.value.length>7?'43px':'62px';
    page.intake=t('intake')+total+' ›';
    page.daySize=page.intake.length>24?'22px':'25px';
    page.repeatLabel=(u.hasRecords?'+ ':'')+t('repeat');
    page.undoLabel=t('undo');
    page.ink=u.hasRecords?'#ffffff':'#99a1ad';
    page.rail=limit?'#363e49':page.bg;
    page.progress=(limit?Math.round(288*Math.min(1,u.summary.today/limit)):0)+'px';
    page.hint=status?status+' · '+t('plan')+' ›':'';
  };
  function release() {
    if (u.stopPlot) u.stopPlot();
    knob.release();
    rotate=null;
    focused=false;
  }
  function draw(screen,title,value,note,buttons,exit,footer) {
    release();
    u.screen=screen;
    const home=screen==='home';
    page.accent=themes[u.prefs.theme || 0];
    page.face=home?'466px':'0px';
    page.panel=home?'0px':'466px';
    page.title=title;
    page.value=String(value);
    page.valueBg=screen==='history'?'#22262c':page.bg;
    page.note=note;
    page.minus='';
    page.plus='';
    page.track='0px';
    page.chart='0px';
    page.summary='';
    page.strip='0px';
    back=exit;
    actions=[];
    for (let i=0;i<13;i++) {
      const pair=i<10?buttons[i]:(footer || [])[i-10];
      page['b'+i]=pair?pair[0]:'';
      actions[i]=pair && pair[1];
    }
    if (exit && !page.b10) { page.b10=t('back');actions[10]=exit; }
    if (u.arrange) u.arrange();
  }
  function press(id) {
    const action=id===16 && u.screen==='history'?u.historyStats:actions[id];
    if (!u.live || page.busy || !action) return;
    if (u.stopScan) u.stopScan();
    try { action(); } catch(e) { page.note=t('invalid'); }
  }
  function swipe(direction) {
    if (!u.live || page.busy) return;
    if (u.flip && (direction==='up' || direction==='down')) {u.flip(direction);return;}
    const target=swipeTarget(u.screen,direction);
    if (target && u.stopScan) u.stopScan();
    if (target==='back' && back) back();
    else if (target && target!=='back') u.main(target);
  }
  function turn(event) {
    const delta=knob.turn(event);
    if (u.live && !page.busy && rotate && delta) rotate(delta);
  }
  function number(name,initial,step,accept,exit) {
    let raw=initial===null?'':String(initial);
    let replace=true;
    function show() { page.value=raw || '—';page.note=(focused?t('out'):t('focus'))+' ↑    [ . ]'; }
    function append(d) {
      if (replace) raw='';
      replace=false;
      if (d==='.' && raw.indexOf('.')>=0) return;
      if (raw.length>=12) throw Error('Input length');
      raw+=(d==='.' && !raw?'0.':d);
      show();
    }
    const keys=[];
    for (let i=0;i<10;i++) keys.push([String(i),()=>append(String(i))]);
    function ok() {
      if (!raw || raw.charAt(raw.length-1)==='.' || !isFinite(Number(raw))) throw Error('Value');
      accept(Number(raw));
    }
    draw('number',name,'','',keys,exit,[null,['OK',ok],['Del',()=>{
      replace=false;raw=raw.slice(0,-1);show();
    }]]);
    page.minus='−';page.plus='+';page.track='34px';
    rotate=delta=>{
      raw=String(Math.round((Number(raw || 0)+delta*step)*1000000)/1000000);
      replace=true;show();
    };
    actions[13]=()=>rotate(-1);
    actions[14]=()=>rotate(1);
    actions[15]=()=>append('.');
    actions[16]=()=>{
      if (knob.focus(page)) focused=!focused;
      show();
    };
    show();
  }
  u.axis=step=>{
    page.minus='−';page.plus='+';page.track='34px';
    rotate=step;
    actions[13]=()=>step(-1);
    actions[14]=()=>step(1);
    actions[16]=()=>{
      if (knob.focus(page)) focused=!focused;
      page.note=t(focused?'out':'focus');
    };
  };
  function confirm(name,yes,no) {
    draw('confirm',name,t('confirm'),'',[[t('no'),no],[t('yes'),yes]],no);
  }
  apply();
  return Object.assign(u,{enabled:id=>!!actions[id],draw,t,press,swipe,turn,number,confirm,apply,release});
}
