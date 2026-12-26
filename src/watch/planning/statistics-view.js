import { levels } from '../../storage/goals.js';
import { paintStatistics } from './statistics-plot.js';
import { lastDrinkDays } from '../../statistics/last-drink-time.js';

const periods = ['week','month','year'];
const awardTypes = ['daily','evening','regularity'];

const rounded = value=>String(Math.round(value*100)/100);

export function statisticsView(u) {
  const {draw,t}=u;
  u.openStats=back=>{
    let period=0;
    function load() {
      draw('statistics',t('stats'),'—',t('wait'),[],back);
      const last=lastDrinkDays();
      u.statistics({period:periods[period],include:last.include,next:result=>{
        result.lastMinute=last.finish().minute;
        show(result);
      },failed:()=>{
        draw('statistics',t('stats'),'—',t('error'),[[t('refresh'),load]],back);
      }});
    }
    function drinks(back) {
      const title=t('drinks'), note=t(periods[period]);
      draw('breakdown',title,'—',t('wait'),[],back);
      u.statistics({period:periods[period],drinks:true,failed:()=>{
        draw('breakdown',title,'—',t('error'),[[t('refresh'),()=>drinks(back)]],back);
      },next:result=>{
        const data=result.drinks;
        let mode=0;
        function view() {
          const rank=mode===1?data.byMg:data.byEntries;
          const rows=mode ? rank && rank.leaders : data.categories;
          const modes=['category','topMg','topEntries','byTime'];
          const next=(mode+1)%4;
          const lines=mode===3?data.categories.length?data.intervals.map((mg,i)=>[
            ('0'+i*4).slice(-2)+'–'+('0'+(i*4+4)).slice(-2)+' · '+rounded(mg)+' mg'
          ]):[]:rows && rows.map(row=>[(mode?row.name:t(row.name))+' · '+
            (mode===2?row.entries+' '+(row.entries===1 && u.lang==='en'?'entry':t('entryCount')):row.recordedMg+' mg')]) || [[t('unknown')]];
          if (mode && mode<3 && rank && rank.cutoffTie) lines.push([t('tied')]);
          draw('breakdown',title,t(modes[mode]),note,
            lines.length?lines:[[t('empty')]],back,
            [null,[t(modes[next])+' ›',()=>{mode=next;view();}]]);
        }
        view();
      }});
    }
    function chart(back) {
      draw('statsPlot',t('graph'),'—',t('wait'),[],back);
      u.statistics({period:periods[period],chart:true,next:result=>{
        let bars=true;
        function view(month,selected,exit) {
          const data=result.chart;
          const {points,unit}=u.chartSeries(data.rows,data.bounds,periods[period],month);
          function render() {
            const point=points[selected];
            const observed=point && point.observedDays;
            draw('statsPlot',t(bars?'bars':'line'),observed?rounded(point.recordedMg)+' mg':'—',
              point?String(point.key):t('empty'),[
                selected>0?[t('prev'),()=>{selected--;render();}]:null,
                selected+1<points.length?[t('more'),()=>{selected++;render();}]:null
              ],exit,[null,[t(bars?'line':'bars'),()=>{bars=!bars;render();}],
                unit==='month' && observed?[t('month')+' ›',()=>view(point.key%100,0,render)]:null]);
            const page=u.page;
            page.chart='128px';
            u.stopPlot=u.plotFrame.cancel;
            u.plotFrame.request(()=>{
              if (page.$refs && page.$refs.plot) paintStatistics(page.$refs.plot.getContext('2d'),points,selected,bars,page.accent);
            });
          }
          render();
        }
        view(undefined,0,back);
      },failed:()=>draw('statsPlot',t('graph'),'—',t('error'),[[t('refresh'),()=>chart(back)]],back)});
    }
    function show(result) {
      const g=result.goal;
      function goals() {
        draw('goalsReport',t('inGoal'),g.percent===null?'—':rounded(g.percent)+'%',
          t(periods[period])+' · '+g.withinDays+' / '+g.eligibleDays,[
            [t('empty')+' · '+g.emptyDays],
            [t('unavailable')+' · '+g.noGoalDays],
            [t('goalRun')+' · '+(result.daily? '≥ '+result.daily+' '+t('dayShort'):'—')]
          ],()=>{show(result);u.flip('up');});
      }
      const current=result.stats.current;
      const comparison=result.stats.comparison;
      const difference=comparison ? (comparison.changeMg>0?'+':'')+rounded(comparison.changeMg)+' '+t('mgDay') : '—';
      const regularity=result.regularity || current.days
        ? (result.regularityAtLeast?t('atLeast')+' ':'')+result.regularity+' '+t('dayShort') : '—';
      const awards=awardTypes.map(type=>{
        const earned=levels.filter(level=>result.awarded.some(a=>a && a.type===type && a.level===level));
        return earned.length?[t(type==='daily'?'day':type==='evening'?'sleep':'streak')+' · '+earned.join(' / ')]:null;
      }).filter(Boolean);
      const minute=Math.round(result.lastMinute)%1440;
      const time=result.lastMinute===null?'—':('0'+Math.floor(minute/60)).slice(-2)+':'+('0'+minute%60).slice(-2);
      draw('statistics',t('stats'),current.averageMg===null?'—':rounded(current.averageMg)+' '+t('mgDay'),
        t(periods[period])+' · '+t('avg'),[
          [t('change')+' · '+difference],
          [t('streak')+' · '+regularity],
          awards.length?[t('awards')+' ›',()=>draw('awards',t('awards'),'','',awards,()=>show(result))]
            :[t('awards')+' · —'],
          [t('drinks')+' ›',()=>drinks(()=>show(result))],
          [t('avgLast')+' · '+time],[t('inGoal')+' ›',goals]
        ],back,[null,[t('period'),()=>{period=(period+1)%periods.length;load();}],
          [t('graph'),()=>chart(()=>show(result))]]);
    }
    load();
  };
}
