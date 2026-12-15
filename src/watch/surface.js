import {crown,swipeTarget} from './navigation.js';
import {language,themes,label} from './labels.js';

export function surface(page,system) {
  const knob=crown();
  let actions=[], back, rotate, focused=false;
  const u={page,system,prefs:{},lang:'en',live:true};
  function t(key) { return label(u.lang,key); }
  function apply() {
    u.lang=language(u.prefs.lang,u.system);
    page.bg=themes[u.prefs.theme || 0];
  }
  function release() {
    if (u.stopPlot) u.stopPlot();
    knob.release();
    rotate=null;
    focused=false;
  }
  function draw(screen,title,value,note,buttons,exit,footer) {
    release();
    u.screen=screen;
    const home=screen==='home',menu=screen==='more';
    page.bg=home || menu?'#0c0e12':themes[u.prefs.theme || 0];
    page.face=home?'466px':'0px';
    page.panel=home?'0px':'466px';
    page.heading=menu?'0px':'76px';
    page.centerWidth=menu?'106px':'88px';
    page.first=menu?'0px':'43px';
    page.lowerPair=menu?'49px':'43px';
    page.title=title;
    page.value=String(value);
    page.note=note;
    page.minus='';
    page.plus='';
    page.track='0px';
    page.chart='0px';
    page.summary='';
    page.strip='0px';
    page.footer='43px';
    page.lower=menu?'49px':'43px';
    back=exit;
    actions=[];
    for (let i=0;i<13;i++) {
      const pair=i<10?buttons[i]:(footer || [])[i-10];
      page['b'+i]=pair?pair[0]:'';
      actions[i]=pair && pair[1];
      if (i<10) page['tone'+i]=actions[i]?(menu?'#303640':'#18171b'):page.bg;
    }
    if (exit && !page.b10) { page.b10=t('back');actions[10]=exit; }
  }
  function press(id) {
    if (!u.live || page.busy || !actions[id]) return;
    if (u.stopScan) u.stopScan();
    try { actions[id](); } catch(e) { page.note=t('invalid'); }
  }
  function swipe(direction) {
    if (!u.live || page.busy) return;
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
    page.minus='−';page.plus='+';page.track='24px';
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
    page.minus='−';page.plus='+';page.track='24px';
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
  return Object.assign(u,{draw,t,press,swipe,turn,number,confirm,apply,release});
}
