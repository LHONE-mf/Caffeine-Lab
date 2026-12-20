const periods = ['week','month','year'];
const awardTypes = ['daily','evening','regularity'];
const levels = [7,30,90,365];
const rounded = value=>String(Math.round(value*100)/100);

export function statisticsView(u) {
  const {draw,t}=u;
  u.openStats=back=>{
    let period=0;
    function load() {
      draw('statistics',t('stats'),'—',t('wait'),[],back);
      u.statistics({period:periods[period],next:show,failed:()=>{
        draw('statistics',t('stats'),'—',t('error'),[[t('refresh'),load]],back);
      }});
    }
    function show(result) {
      const current=result.stats.current;
      const comparison=result.stats.comparison;
      const difference=comparison ? (comparison.changeMg>0?'+':'')+rounded(comparison.changeMg)+' '+t('mgDay') : '—';
      const regularity=result.regularity || current.days
        ? (result.regularityAtLeast?t('atLeast')+' ':'')+result.regularity+' '+t('dayShort') : '—';
      const awards=awardTypes.map(type=>{
        const earned=levels.filter(level=>result.awarded.some(a=>a && a.type===type && a.level===level));
        return earned.length?[t(type==='daily'?'day':type==='evening'?'sleep':'streak')+' · '+earned.join(' / ')]:null;
      }).filter(Boolean);
      draw('statistics',t('stats'),current.averageMg===null?'—':rounded(current.averageMg)+' '+t('mgDay'),
        t(periods[period])+' · '+t('avg'),[
          [t('change')+' · '+difference],
          [t('streak')+' · '+regularity],
          awards.length?[t('awards')+' ›',()=>draw('awards',t('awards'),'','',awards,()=>show(result))]
            :[t('awards')+' · —']
        ],back,[null,[t('period'),()=>{period=(period+1)%periods.length;load();}]]);
    }
    load();
  };
}
