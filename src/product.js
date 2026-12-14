import {planning} from './watch/planning/planning.js';
import {surface} from './watch/surface.js';
import {profileControls} from './watch/profile.js';
import {drinks} from './watch/drinks.js';
import {settingsScreen} from './watch/settings.js';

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
    io.attach(u);
    drinks(u);
    planning(u);
    settingsScreen(u,profileControls(u));
    u.draw('loading','Caffeine Lab','P5',u.t('wait'),[]);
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
    if (current && current.page===page && current[key]) current[key](value);
  }
  return {show,hide,event};
}
