const MINUTES_PER_DAY = 1440;
const RADIANS_PER_MINUTE = 2*Math.PI/MINUTES_PER_DAY;

export function lastDrinkDays() {
  const last = Object.create(null);
  function include(row) {
    const day = row.day;
    const previous = last[day];
    if (!previous || row.at > previous.at || (row.at === previous.at && row.id > previous.id)) {
      const winner = previous || (last[day]={});
      winner.at=row.at;
      winner.id=row.id;
      winner.offset=row.offset;
    }
  }
  function finish() {
    const keys = Object.keys(last);
    const days = keys.length;
    if (!days) return {days,minute:null,resultantLength:null};
    let sin = 0, cos = 0, minute = 0;
    for (let i=0;i<days;i++) {
      const row = last[keys[i]];
      const time = new Date(row.at+row.offset*60000);
      minute = time.getUTCHours()*60 + time.getUTCMinutes();
      const angle = minute * RADIANS_PER_MINUTE;
      sin += Math.sin(angle);
      cos += Math.cos(angle);
    }
    if (days===1) return {days,minute,resultantLength:1};

    const resultantLength = Math.sqrt(sin*sin+cos*cos)/days;
    if (resultantLength < 0.1) return {days,minute:null,resultantLength};
    minute = (Math.atan2(sin,cos)/RADIANS_PER_MINUTE + MINUTES_PER_DAY) % MINUTES_PER_DAY;
    return {days,minute,resultantLength};
  }
  return {include,finish};
}
