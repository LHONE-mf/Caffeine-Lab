import {localDay} from '../storage/records.js';

export function clock(at,offset) {
  const d=new Date(at+offset*60000);
  return {day:localDay(at,offset),hour:d.getUTCHours(),minute:d.getUTCMinutes(),offset};
}
export function instant(c) {
  const month=Math.floor(c.day/100)%100,day=c.day%100;
  const d=new Date(0);
  d.setUTCFullYear(Math.floor(c.day/10000),month-1,day);
  d.setUTCHours(c.hour,c.minute,0,0);
  const at=d.getTime()-c.offset*60000;
  if (localDay(at,c.offset)!==c.day || d.getUTCHours()!==c.hour ||
      d.getUTCMinutes()!==c.minute) throw Error('Date');
  return at;
}
export function stamp(c) {
  return String(c.day)+' '+('0'+c.hour).slice(-2)+':'+('0'+c.minute).slice(-2);
}
export function chooseTime(u,current,done,back) {
  const {draw,t,number}=u;
  const at=current?current.at:u.now();
  const c=clock(at,current?current.offset:-new Date(at).getTimezoneOffset());
  function field(key,title,min,max) {
    return [t(title)+' '+c[key],()=>number(t(title),c[key],1,n=>{
      if (n<min || n>max || Math.floor(n)!==n) throw Error('Time');
      c[key]=n;
      view();
    },view)];
  }
  function view() {
    draw('time',t('time'),stamp(c),'UTC '+(c.offset>=0?'+':'')+c.offset+' min',[
      field('day','editDay',10101,99991231),field('hour','hour',0,23),
      field('minute','minute',0,59),field('offset','offset',-840,840),
      ['± UTC',()=>{c.offset=-c.offset;view();}],
      [t('now'),()=>done(null)],
      ['OK',()=>{
        const time=instant(c);
        if (time>u.now()) { u.page.note=t('future');return; }
        done({at:time,offset:c.offset});
      }]
    ],back);
  }
  view();
}
