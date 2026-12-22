const MINUTES_PER_DAY = 1440;
const RADIANS_PER_MINUTE = 2*Math.PI/MINUTES_PER_DAY;

export function lastDrinkDays() {
  const last = new Map();
  function include(row) {
    const day = row.day;
    const previous = last.get(day);
    if (!previous || row.at > previous.at || (row.at === previous.at && row.id > previous.id)) {
      last.set(day,row);
    }
  }
  function finish() {
    const days = last.size;
    if (!days) return {days,minute:null,resultantLength:null};
    let sin = 0, cos = 0, minute = 0;
    for (const row of last.values()) {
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
