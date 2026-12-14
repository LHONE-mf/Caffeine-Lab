import {series,comparison} from '../forecast/series.js';
import {horizontal,paint,frames} from '../forecast/plot.js';
import {clock,stamp} from './time.js';

export function localStamp(at) {
  const ms=Math.round(at);
  return stamp(clock(ms,-new Date(ms).getTimezoneOffset()));
}

export function mg(x) { return x>0 && x<1?'<1':String(Math.round(x)); }

// Read only on request. Bound the scratch space independently of journal
// capacity. Never return a truncated history as a complete projection.
export function readForecast(db,done,now) {
  const rows=[];
  let index=0;
  function next() {
    if (index===db.root.count) {done({rows,now});return;}
    db.read(index++,part=>{
      if (rows.length+part.length>128) {done(null);return;}
      for (let i=0;i<part.length;i++) {
        const {at,day,mg,lo,hi,absorptionHalfLifeMinutes,eliminationHalfLifeHours}=part[i];
        if (at>now) throw Error('Calculation error');
        rows.push({at,day,mg,lo,hi,absorptionHalfLifeMinutes,eliminationHalfLifeHours});
      }
      next();
    });
  }
  next();
}

export function graphScreen(u,later,clear) {
  const {t,page,draw}=u;
  const frame=frames(later,clear,u.now);
  function refresh(s,p,bounds) {
    frame.request(()=>{
      if (!u.live || u.screen!=='graph' || page.busy) return;
      try {paint(page.$refs.plot.getContext('2d'),s,p.at,bounds);}
      catch (e) {page.note=t('error')+' Canvas';}
    });
  }
  function bind(s,index,select,expand) {
    const pts=s.points;
    page.chart='128px';
    page.lower='0px';
    u.stopPlot=()=>{frame.cancel();u.plot=null;u.stopPlot=null;};
    u.plot=event=>{
      const x=event && event.globalX;
      if (typeof x!=='number' || x<105 || x>361) return;
      if (expand) {expand();return;}
      let nearest=Infinity;
      for (let i=0;i<pts.length;i++) {
        const diff=Math.abs(horizontal(s,pts[i].at)+105-x);
        if (diff<nearest || (diff===nearest && (pts[i].dose || !pts[index].dose))) {nearest=diff;index=i;}
      }
      select(index);
    };
    u.axis(delta=>{
      index=Math.max(0,Math.min(pts.length-1,index+delta));
      select(index);
    });
  }
  u.compare=(rows,now,result,back)=>{
    const s=comparison(rows,now,result.dose,result.sleepAt);
    let index=s.points.length-1;
    while (s.points[index].at>result.dose.at) index--;
    function select(i) {
      const p=s.points[i];
      page.title=localStamp(p.at);
      page.value='R '+mg(p.base)+' → '+mg(p.R)+' mg';
      page.note=t('model')+' · '+t('central');
      refresh(s,p,false);
    }
    draw('graph','','','',[[t('withoutCup')],[t('withCup')],[localStamp(result.dose.at).slice(-5)],['+'+result.dose.mg+' mg']],back);
    bind(s,index,select,null);
    select(index);
  };
  u.forecast=()=>{
    u.read(readForecast,data=>{
      if (!data) {draw('dense',t('graph'),'—',t('dense'),[],u.reload);return;}
      const {rows,now}=data;
      let hours=24,day=null,bounds=false,detail=false;
      function view() {
        const moment=u.now();
        const s=series(rows,moment,hours,day,detail?240:120);
        if (!s) {draw('dense',t('graph'),'—',t('dense'),[],u.reload);return;}
        const pts=s.points;
        let index=pts.length-1;
        while (index>0 && pts[index].at>moment) index--;
        function show() {
          const p=pts[index];
          page.title=localStamp(p.at)+(p.dose?' +'+p.dose:'');
          page.value='R '+mg(p.R)+'   M '+mg(p.M)+' mg';
          page.note=bounds?'R '+Math.floor(p.lo)+'–'+Math.ceil(p.hi)+' mg'+(p.incomplete?' · ?':''):
            (detail?t('focus'):t('graph'))+' · '+(day?day:hours+' h');
          refresh(s,pts[index],bounds);
        }
        function scale() {
          if (!day) hours=hours===12?24:hours===24?48:12;
          day=null;detail=true;view();
        }
        function date() {
          u.number(t('date'),day || Number(localStamp(now).slice(0,8)),1,n=>{
            const d=new Date(Math.floor(n/10000),Math.floor(n/100)%100-1,n%100);
            if (n>Number(localStamp(now).slice(0,8)) || Number(localStamp(d.getTime()).slice(0,8))!==n) throw Error('Date');
            day=n;detail=true;view();
          },view);
        }
        draw('graph',t('graph'),'','',[
          [day?'12/24/48':hours+' h',scale],[t('editDay'),date],
          [t('range')+' '+t(bounds?'on':'off'),()=>{bounds=!bounds;show();}],
          [t('peak'),()=>metrics(u,s.peak,pts[index],view)]
        ],u.reload,[null,[t('reload'),u.forecast],u.plan?[t('plan'),()=>u.plan(data,view)]:null]);
        bind(s,index,i=>{index=i;show();},detail?null:()=>{detail=true;view();});
        show();
      }
      view();
    });
  };
}

// Resolve both instants through the journal, including archived profiles.
function metrics(u,peak,p,back) {
  u.read((db,done)=>db.lookup(p.at,selected=>db.lookup(peak.at,top=>done({selected,top}))),data=>{
    function relative(value,profile,litres) {
      if (!profile.massKg) return '—';
      const n=value/profile.massKg/(litres?profile.vdLitresPerKg:1);
      return n.toFixed(2);
    }
    const {selected,top}=data;
    u.draw('metrics','M · '+localStamp(peak.at),mg(peak.M)+' mg',
      relative(peak.M,top,true)+' mg/L',[
        ['R '+mg(p.R)+' mg'],['M '+mg(p.M)+' mg'],
        [relative(p.R,selected,false)+' mg/kg'],[relative(p.M,selected,true)+' mg/L'],
        [localStamp(p.at).slice(0,8)],[localStamp(p.at).slice(-5)],
        [u.t('mass')],[selected.massKg?selected.massKg+' kg':'—']
      ],back);
  });
}
