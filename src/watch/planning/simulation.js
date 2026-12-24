import {simulate} from '../../forecast/simulation.js';
import {serving} from '../../catalog/servings.js';
import {manual} from '../home.js';
import {localStamp,mg} from './graph.js';

function shortTime(at) {
  const stamp=localStamp(at);
  return stamp.slice(4,6)+'/'+stamp.slice(6);
}

// Selection is read-only. In particular the ordinary catalog's edit,
// favorite and registration controls must not be active during modeling.
export function simulation(u,rows,upper,once,back,reason,amount) {
  const {t,draw,number}=u;
  let drink=null,when=null;
  function choose(index) {
    const items=u.drinkBook.list(u.root);
    const i=(index+items.length)%items.length;
    const item=serving(items[i],1,u.lang);
    draw('pick',item.name,item.mg+' mg',t('model'),[
      [t('prev'),()=>choose(i-1)],[t('more'),()=>choose(i+1)],
      [t('simulate'),()=>{drink=item;view();}]
    ],view);
  }
  function input() {
    number('mg',null,1,n=>{
      if (n<0) throw Error('Dose');
      drink={mg:n,lo:n,hi:n};
      view();
    },view);
  }
  function delay() {
    number('+ min',null,1,n=>{
      if (n<0 || n>2880 || n!==Math.floor(n)) throw Error('Time');
      when=n?u.now()+n*60000:null;
      view();
    },view);
  }
  function taken() {
    const actual=drink.drinkId?drink:manual(drink.mg);
    u.confirm(t('logNow')+' '+actual.mg+' mg',()=>u.register(actual),view);
  }
  function view() {
    const now=u.now();
    const at=when===null?now:when;
    const buttons=[[t('manual'),input],[t('catalog'),()=>choose(0)],
      ['+ min',delay],[t('now'),()=>{when=null;view();}]];
    const title=t('simulate')+' · '+t(upper?'upper':'central');
    if (!drink || at<now) {
      draw('simulation',title,at<now?t('past'):t('drink'),t('model'),buttons,back);
      return;
    }
    const result=simulate(rows,now,u.profile,{mg:drink.mg,lo:drink.lo,hi:drink.hi,at},upper,once);
    if (result.reason) {draw('simulation',title,reason(result.reason),t('model'),buttons,back);return;}
    const {forecast,baseline,latest,sleepAt,daily}=result;
    let value;
    if (forecast.reason) value=reason(forecast.reason);
    else {
      const before=upper?baseline.hi:baseline.mg;
      value='R '+mg(before)+' → '+mg(forecast.mg)+' mg'+(forecast.limited?' *':'');
    }
    if (result.warning) value+=' !';
    const cutoff=latest.reason?reason(latest.reason):
      (latest.untilSleep?t('until'):shortTime(latest.at))+(latest.limited?' *':'');
    buttons.push([t(upper?'central':'upper'),()=>{upper=!upper;view();}],
      [t('day')+' '+amount(daily.budget)],[t('sleep')],[sleepAt===null?'—':shortTime(sleepAt)],
      [t('latest')],[cutoff]);
    draw('simulation',title,value,shortTime(at)+' · +'+drink.mg+' mg',buttons,back,
      [null,[t('graph'),()=>u.compare(rows,now,result,view)],when===null?[t('logNow'),taken]:null]);
  }
  view();
}
