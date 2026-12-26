import {series,comparison} from '../../forecast/series.js';
import {horizontal,paint,frames} from './plot.js';
import {clock,stamp} from '../time.js';

export function localStamp(at) {
  const ms=Math.round(at);
  return stamp(clock(ms,-new Date(ms).getTimezoneOffset()));
}

export function mg(x) { return x>0 && x<1?'<1':String(Math.round(x)); }

// Read a bounded snapshot. Bound the scratch space independently of journal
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
  u.localStamp=localStamp;
  u.mg=mg;
  u.paintPlot=paint=>{
    page.chart='128px';
    u.stopPlot=frame.cancel;
    frame.request(()=>{if(page.$refs && page.$refs.plot) paint(page.$refs.plot.getContext('2d'));});
  };
  u.openPlan=()=>u.read(readForecast,data=>{
    if (data) u.plan(data,u.reload);
    else draw('dense',t('graph'),'—',t('dense'),[],u.reload);
  });
  u.dashboard=(limit,menu)=>{
    const {now,rows}=u.snapshot;
    if (menu) page.strip='44px';
    const status=page.hint;
    function summary(text) {
      page.summary=text;
      if (!status) page.hint=text+' ›';
    }
    summary(t('wait'));
    const canvas=menu && page.$refs && page.$refs.plot;
    if (canvas) page.chart='52px';
    function failed() {page.chart='0px';summary('— '+t('error'));}
    function display(data) {
      if (!menu && u.checkAwards) u.checkAwards();
      if (!data) {page.chart='0px';summary('— '+t('dense'));return;}
      try {
        summary(u.overview(data.rows,now));
        if (!canvas) return;
        u.plot=()=>u.forecast(true);
        u.stopPlot=()=>{frame.cancel();u.plot=null;u.stopPlot=null;};
        frame.request(()=>{
          if (!u.live || u.screen!=='more' || page.busy) return;
          try {
            const s=series(data.rows,now,24,null,96,true);
            if (!s) {page.chart='0px';page.note=t('dense');return;}
            paint(canvas.getContext('2d'),s,false,{limit,today:u.summary.today,color:page.accent});
          } catch (e) {page.chart='0px';page.note=t('error')+' Canvas';}
        });
      } catch (e) {failed();}
    }
    if (rows) display({rows});
    else u.background((db,done)=>readForecast(db,done,now),display,failed);
  };
  // Keep the white now line on the canvas. Hide the movable line outside
  // the clipped 256 px stack when both instants coincide.
  function cursor(s,at) {
    page.cursorX=at===s.now?'256px':horizontal(s,at)+'px';
  }
  function refresh(s,bounds) {
    frame.request(()=>{
      if (!u.live || u.screen!=='graph' || page.busy) return;
      try {paint(page.$refs.plot.getContext('2d'),s,bounds);}
      catch (e) {page.note=t('error')+' Canvas';}
    });
  }
  function bind(s,index,select,expand) {
    const pts=s.points;
    page.chart='128px';
    u.stopPlot=()=>{frame.cancel();page.cursorX='256px';u.plot=null;u.stopPlot=null;};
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
      cursor(s,p.at);
    }
    draw('graph','','','',[[t('withoutCup')],[t('withCup')],[localStamp(result.dose.at).slice(-5)],['+'+result.dose.mg+' mg']],back);
    bind(s,index,select,null);
    select(index);
    refresh(s,false);
  };
  u.forecast=expanded=>{
    u.read(readForecast,data=>{
      if (!data) {draw('dense',t('graph'),'—',t('dense'),[],u.reload);return;}
      const {rows}=data;
      let hours=24,day=null,bounds=false,detail=expanded===true;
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
          cursor(s,p.at);
        }
        function scale() {
          if (!day) hours=hours===12?24:hours===24?48:12;
          day=null;detail=true;view();
        }
        function date() {
          u.number(t('date'),day || Number(localStamp(u.now()).slice(0,8)),1,n=>{
            const d=new Date(Math.floor(n/10000),Math.floor(n/100)%100-1,n%100);
            if (n>Number(localStamp(u.now()).slice(0,8)) || Number(localStamp(d.getTime()).slice(0,8))!==n) throw Error('Date');
            day=n;detail=true;view();
          },chart);
        }
        function tools() {
          draw('graphTools',t('graph'),page.value,page.title,[
            null,[t('editDay'),date],
            [t('range')+' '+t(bounds?'on':'off'),()=>{bounds=!bounds;chart();}],
            [t('peak'),()=>metrics(u,s.peak,pts[index],chart,!day && s.peak.at===moment)],
            [t('reload'),u.forecast]
          ],chart);
        }
        function chart() {
          draw('graph',t('graph'),'','',[
            [day?'12/24/48':hours+' h',scale],null,null,null,[t('tools'),tools]
          ],u.reload,[null,null,u.plan?[t('plan'),()=>u.plan(data,view)]:null]);
          bind(s,index,i=>{index=i;show();},detail?null:()=>{detail=true;view();});
          page.track='54px';
          page.axisWidth='126px';
          page.axisHeight='10px';
          page.stepSize='48px';page.stepWidth='84px';
          show();
          refresh(s,bounds);
        }
        chart();
      }
      view();
    });
  };
}

// Resolve both instants through the journal, including archived profiles.
function metrics(u,peak,p,back,isNow) {
  u.read((db,done)=>db.lookup(p.at,selected=>db.lookup(peak.at,top=>done({selected,top}))),data=>{
    function relative(value,profile,litres) {
      if (!profile.massKg) return '—';
      const n=value/profile.massKg/(litres?profile.vdLitresPerKg:1);
      return n.toFixed(2);
    }
    const {selected,top}=data;
    u.draw('metrics','M · '+(isNow?u.t('now'):localStamp(peak.at)),mg(peak.M)+' mg',
      relative(peak.M,top,true)+' mg/L',[
        ['R '+mg(p.R)+' mg'],['M '+mg(p.M)+' mg'],
        [relative(p.R,selected,false)+' mg/kg'],[relative(p.M,selected,true)+' mg/L'],
        [localStamp(p.at).slice(0,8)],[localStamp(p.at).slice(-5)],
        [u.t('mass')],[selected.massKg?selected.massKg+' kg':'—']
      ],back);
  });
}
