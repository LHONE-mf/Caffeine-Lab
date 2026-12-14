// The weekday belongs to the date of sleep, Monday first. Reconstruct
// civil dates on each request so a zone change never reuses a stale UTC time.
export function nextSleep(at,week,once) {
  const d=new Date(at);
  for (let i=0;i<=7;i++) {
    const day=new Date(d.getFullYear(),d.getMonth(),d.getDate()+i,12);
    const minutes=once===null?week[(day.getDay()+6)%7]:once;
    if (minutes===null) continue;
    const h=Math.floor(minutes/60),m=minutes%60;
    const bedtime=new Date(day.getFullYear(),day.getMonth(),day.getDate(),h,m);
    if (bedtime.getTime()<=at) continue;
    // Do not silently normalize a nonexistent local time to another hour.
    if (bedtime.getHours()!==h || bedtime.getMinutes()!==m) return null;
    return bedtime.getTime();
  }
  return null;
}

export function parseSleep(hhmm) {
  if (hhmm<0 || hhmm>2359 || hhmm%100>=60 || Math.floor(hhmm)!==hhmm) throw Error('HHMM');
  return Math.floor(hhmm/100)*60+hhmm%100;
}
