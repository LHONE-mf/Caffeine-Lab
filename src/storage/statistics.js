import { dailyGoals } from './goals.js';
import { profileAt, sameGoal } from './settings.js';
import { calendarDay, completedDays, periodBounds, ordinal } from './periods.js';

const STREAK_DAYS = 365;

// One read transaction, one page in memory. Journal pages may be appended
// out of date order, so only the saved month can be used to skip a page.
export function readStatistics(db, options, done) {
  const {today,previousStart,currentStart} = periodBounds(options);
  const end = calendarDay(today);
  const current = calendarDay(currentStart);
  const streakFrom = calendarDay((options.first ?? today-1)+1-STREAK_DAYS);
  const start = Math.min(calendarDay(previousStart),streakFrom);
  const firstMonth = Math.floor(start/100);
  const lastMonth = Math.floor(calendarDay(today-1)/100);
  const days = Object.create(null);
  let index = 0;

  function scan() {
    if (index===db.root.count) {
      const rows = Object.keys(days).map(date=>days[date]);
      if (options.visit || options.goals) rows.sort((a,b)=>a.day-b.day);
      if (options.visit) {
        resolveGoals(db,rows,options.massAt,start,0,()=>{
          rows.forEach(row=>options.visit(row,ordinal(row.day)));
          done();
        });
        return;
      }
      let regularity = 0;
      while (regularity<STREAK_DAYS && days[calendarDay(today-1-regularity)]) regularity++;
      // The legacy journal has a known earliest record or clear date, but
      // does not always contain the local date of first launch.
      const since = db.root.since ?? end;
      const stats = completedDays(rows,{now:options.now,offset:options.offset,period:options.period,since});
      const chart=options.chart?{rows,bounds:{today,currentStart,observed:today-stats.current.days}}:null;
      const result={stats,chart,awarded:db.root.awards,regularity,
        regularityAtLeast:regularity===STREAK_DAYS};
      if (options.goals) resolveGoals(db,rows,options.now,current,stats.current.emptyDays,goal=>{
        let i=rows.length;
        while (i>rows.length-regularity && rows[i-1].met) i--;
        result.daily=rows.length-i;
        result.goal=goal;
        done(result);
      },calendarDay(today-regularity));
      else done(result);
      return;
    }
    const page = index++;
    db.info(page,meta=>{
      if (meta[0]<firstMonth || meta[0]>lastMonth) { scan();return; }
      db.read(page,rows=>{
        for (let i=0;i<rows.length;i++) {
          const row = rows[i];
          if (row.day<start || row.day>=end) continue;
          const total = days[row.day] || (days[row.day]={day:row.day,mg:0});
          total.mg += row.mg;
          if (options.include && row.day>=current) options.include(row);
        }
        scan();
      });
    });
  }
  scan();
}

// UTC-only profile versions: require the same daily goal at every possible
// midnight (record offsets range from -840 to +840). Walk newest first and
// reuse each lookup back to the start of its validity interval.
function resolveGoals(db,rows,now,start,empty,done,suffix=start) {
  const margin=840*60000;
  const mass=profileAt(db.root,now).massKg;
  const goals=dailyGoals(empty,mass);
  let i=rows.length, upper=Infinity, newer;
  function step(before) {
    if (!i || rows[i-1].day<Math.min(start,suffix)) {
      done(goals.finish());
      return;
    }
    const latest=(ordinal(rows[i-1].day)+1)*86400000+margin;
    let from=-Infinity;
    db.lookup(Math.min(before,latest)-1,p=>{
      const goal=p.dayGoal;
      if (!sameGoal(goal,newer)) upper=before;
      newer=goal;
      while (i) {
        const row=rows[i-1];
        const midnight=(ordinal(row.day)+1)*86400000;
        if (midnight-margin<from) break;
        row.met=goals.include(row.mg,midnight+margin<=upper?goal:undefined,row.day>=start);
        i--;
      }
      step(from);
    },time=>{from=time;});
  }
  step(Infinity);
}
