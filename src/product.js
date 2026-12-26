import {awardScan} from './storage/goals.js';
import {profileControls} from './watch/profile.js';
import {statisticsView} from './watch/planning/statistics-view.js';
import {planning} from './watch/planning/planning.js';
import {surface} from './watch/surface.js';
import {drinks} from './watch/drinks.js';

export function product(io,device,now) {
  let current=null;
  function hide(page) {
    if (!current || current.page!==page) return;
    current.live=false;
    current.release();
    current=null;
    io.cancel();
    page.busy=false;
  }
  function show(page) {
    if (current) hide(current.page);
    const u=surface(page,'en');
    current=u;
    u.now=now;
    u.awardScan=awardScan;
    u.profileForm=profileControls(u);
    io.attach(u);
    statisticsView(u);
    drinks(u);
    planning(u);
    u.draw('loading','Caffeine Lab','',u.t('wait'),[]);
    u.reload();
    try {
      device.getInfo({success:data=>{
        if (!u.live || !data || !data.language) return;
        u.system=data.language;
        if (page.busy || (u.prefs.lang && u.prefs.lang!=='auto')) return;
        u.apply();
        if (u.screen==='home') u.home();
        if (u.screen==='setup') u.setup();
      },fail:()=>{}});
    } catch (e) { /* Default English remains available. */ }
  }
  function event(page,key,value) {
    if (!current || current.page!==page || !current[key]) return;
    if (key==='swipe') current.swiped=now();
    if (key==='plot' && now()-current.swiped<300) return;
    if (current.live && !page.busy) current[key](value);
  }
  return {show,hide,event};
}
