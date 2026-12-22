import {simulation} from './simulation.js';
import {projection} from '../../forecast/plan.js';
import {parseSleep} from '../../forecast/sleep.js';
import {mg,localStamp} from './graph.js';

export function planning(u) {
  const {t}=u;
  function reason(key) {
    if (key==='no-time') return t('noTime');
    if (key==='unknown-upper') return t('noUpper');
    if (key==='disabled') return t('off');
    if (key==='missing-mass') return '— kg?';
    if (key==='missing-sleep') return '— '+t('sleep')+'?';
    if (key==='minimum') return '— min 1 mg';
    return key==='over-48h'?'>48 h':'— max?';
  }
  function amount(b) {
    if (b.reason) return reason(b.reason)+(b.warning?' !':'');
    return b.mg+' mg'+(b.limited?' *':'')+(b.warning?' !':'');
  }
  u.overview=(rows,now)=>{
    const {range,result}=projection(rows,now,u.profile,null,false,true);
    const sleep=t('plan')+' '+(range?mg(range.mg):'—');
    const total=result.total;
    const budget=total.reason==='disabled'?'— '+t('off'):amount(total);
    return '≈ '+sleep+' · '+t('budget')+' '+budget;
  };
  u.plan=(data,back)=>{
    let once=null,upper=false;
    function show() {
      const now=u.now();
      const {result,time,sleepAt,range}=projection(data.rows,now,u.profile,once,upper);
      const {day,evening,total}=result;
      let forecast='— '+t('sleep')+'?';
      if (range) {
        forecast=localStamp(sleepAt)+' · '+t('plan')+' '+mg(range.mg)+' mg';
        if (upper) forecast+=' / '+(range.unknownUpper?'?':Math.ceil(range.hi)+(range.limited?'*':''));
      }
      const when=time.reason?reason(time.reason):localStamp(now+time.minutes*60000).slice(-5)+' +'+time.minutes+'m'+(time.limited?'*':'');
      u.draw('plan',t('budget')+' · '+t(upper?'upper':'central'),amount(total),forecast,[
        [t('day')],[amount(day)],[t('sleep')],[amount(evening)],
        [t('limit')+' · R'],[when],
        [t(upper?'central':'upper'),()=>{upper=!upper;show();}],
        [t('once'),()=>u.number('HHMM',null,1,n=>{once=parseSleep(n);show();},show)],
        [once===null?t('reload'):t('clear'),()=>{once=null;show();}],
        [evening.excess>0?'+'+mg(evening.excess)+' mg':t('model')]
      ],back,[null,['?',help],[t('simulate'),()=>simulation(u,data.rows,upper,once,show,reason,amount)]]);
    }
    function help() {
      u.draw('help',t('model'),'R · '+t('left'),t('budget'),[
        ['!'],[t('above')],['*'],[t('limited')],['max?'],[t('unknown')],
        [t('once')],['HHMM'],['R / max'],[t('sleep')]
      ],show);
    }
    show();
  };
}
