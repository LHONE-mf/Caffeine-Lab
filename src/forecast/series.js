import {HOUR,unitState,doseState} from '../kinetics.js';
import {peakBetween,peak48} from '../peak.js';
import {finite} from '../profile.js';

export function dayWindow(day) {
  const d=new Date(Math.floor(day/10000),Math.floor(day/100)%100-1,day%100);
  const start=d.getTime();
  d.setDate(d.getDate()+1);
  return {start,end:d.getTime()};
}

export function point(rows,at,before) {
  let R=0,M=0,lo=0,hi=0,dose=0,incomplete=false;
  for (let i=0;i<rows.length;i++) {
    const d=rows[i];
    if (d.at>at || (before && d.at===at)) continue;
    const g=unitState(d,at-d.at);
    R+=g.R*d.mg;
    M+=g.M*d.mg;
    lo+=g.R*(d.lo===null?d.mg:d.lo);
    hi+=g.R*(d.hi===null?d.mg:d.hi);
    if (d.lo===null || d.hi===null) incomplete=true;
    if (d.at===at) dose+=d.mg;
  }
  finite(hi,'range');
  return {at,R,M,lo,hi,dose,incomplete};
}

// Reserve both sides of each vertical edge before allocating the regular grid.
export function series(rows,now,hours,day,width,compact=false) {
  const half=hours*HOUR/2;
  const {start,end}=day?dayWindow(day):{start:now-half,end:now+half};
  const times=[start,end];
  const jumps=[];
  if (now>start && now<end) times.push(now);
  for (let i=0;i<rows.length;i++) {
    const at=rows[i].at;
    if (at>=start && at<end && jumps.indexOf(at)<0) {
      jumps.push(at);
      if (times.indexOf(at)<0) times.push(at);
    }
  }
  const peak=peakBetween(rows,start,end,at=>{if(times.indexOf(at)<0)times.push(at);});
  const free=128-times.length-jumps.length;
  if (free<0) return null;
  const steps=Math.min(free+1,Math.ceil(width/4));
  for (let i=1;i<steps;i++) {
    const at=start+(end-start)*i/steps;
    if (times.indexOf(at)<0) times.push(at);
  }
  times.sort((a,b)=>a-b);
  const points=[];
  for (let k=0;k<times.length;k++) {
    const at=times[k];
    if (jumps.indexOf(at)>=0) points.push(point(rows,at,true));
    points.push(point(rows,at,at===end));
  }
  return {points,start,end,now,peak:day || compact?peak:peak48(rows,now)};
}

// Compare central R on a shared axis. Keep the two sides of the simulated
// intake even when it coincides with the first or last sample.
export function comparison(rows,now,dose,sleepAt) {
  const end=Math.min(now+48*HOUR,Math.max(dose.at+6*HOUR,sleepAt || now));
  const times=[dose.at];
  if (sleepAt && sleepAt<end) times.push(sleepAt);
  for (let i=0;i<=60;i++) {
    const at=now+(end-now)*i/60;
    if (at!==dose.at && at!==sleepAt) times.push(at);
  }
  if (sleepAt===end) times.push(end);
  times.sort((a,b)=>a-b);
  const points=[];
  for (let i=0;i<times.length;i++) {
    const at=times[i];
    const base=point(rows,at,false).R;
    if (at===dose.at) points.push({at,base,R:base});
    points.push({at,base,R:base+doseState(dose,at).R});
  }
  return {points,start:now,end,now,comparison:true};
}
