import { dailyGoals } from './goals.js';
import { profileAt } from './settings.js';
import { calendarDay, completedDays, periodBounds, ordinal } from './periods.js';

const STREAK_DAYS = 365;

// One read transaction, one page in memory. Journal pages may be appended
// out of date order, so only the saved month can be used to skip a page.
export function readStatistics(db, options, done) {
  const {today,previousStart,currentStart} = periodBounds(options);
  const end = calendarDay(today);
  const current = calendarDay(currentStart);
  const streakFrom = calendarDay(today-STREAK_DAYS);
  const start = Math.min(calendarDay(previousStart),streakFrom);
  const firstMonth = Math.floor(start/100);
  const lastMonth = Math.floor(calendarDay(today-1)/100);
  const days = Object.create(null);
  let index = 0;

  function scan() {
    if (index===db.root.count) {
      const rows = Object.keys(days).map(date=>days[date]);
      let regularity = 0;
      while (regularity<STREAK_DAYS && days[calendarDay(today-1-regularity)]) regularity++;
      // The legacy journal has a known earliest record or clear date, but
      // does not always contain the local date of first launch.
      const since = db.root.since ?? end;
      const stats = completedDays(rows,{now:options.now,offset:options.offset,period:options.period,since});
      const chart=options.chart?{rows,bounds:{today,currentStart,observed:today-stats.current.days}}:null;
      const result={stats,chart,awarded:db.root.awards,regularity,
        regularityAtLeast:regularity===STREAK_DAYS};
      if (options.goals) resolveGoals(db,rows,result,options.massAt ?? options.now,current,calendarDay(today-regularity),done);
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

// UTC-only profile versions: use a version only if it covers every possible
// midnight (record offsets range from -840 to +840). Walk newest first and
// reuse each lookup back to the start of its validity interval.
function resolveGoals(db,rows,result,now,start,suffix,done) {
  const margin=840*60000;
  const mass=profileAt(db.root,now).massKg;
  const goals=dailyGoals(result.stats.current.emptyDays,mass);
  let i=rows.length, streak=0, active=true;
  rows.sort((a,b)=>a.day-b.day);
  function step() {
    if (!i || rows[i-1].day<Math.min(start,suffix)) {
      result.goal=goals.finish();
      result.daily=streak;
      done(result);
      return;
    }
    let from=-Infinity;
    db.lookup((ordinal(rows[i-1].day)+1)*86400000+margin-1,p=>{
      while (i) {
        const row=rows[i-1];
        const midnight=(ordinal(row.day)+1)*86400000;
        if (midnight+margin<=from) break;
        i--;
        const goal=midnight-margin>=from?p.dayGoal:undefined;
        const met=goals.include(row.mg,goal,row.day>=start);
        active=active && row.day>=suffix && met;
        if (active) streak++;
      }
      step();
    },at=>{from=at;});
  }
  step();
}
