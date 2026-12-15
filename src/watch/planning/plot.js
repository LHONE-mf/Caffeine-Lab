// Fixed 256 px canvas centered on the 466 px GT. Incoming taps use globalX.
export function horizontal(s,at) {
  return 8+Math.round(240*(at-s.start)/(s.end-s.start));
}

export function paint(ctx,s,selected,bounds,meter) {
  const height=meter?38:112;
  const points=s.points;
  let max=1;
  for (let i=0;i<points.length;i++) max=Math.max(max,bounds?points[i].hi:points[i].R);
  ctx.fillStyle='#111216';
  ctx.fillRect(0,0,256,128);
  if (meter && meter.limit) {
    ctx.fillStyle='#48484d';
    ctx.fillRect(8,0,240,5);
    ctx.fillStyle=meter.color;
    ctx.fillRect(8,0,Math.round(240*Math.min(1,meter.today/meter.limit)),5);
  }
  function marker(at,color) {
    if (at<s.start || at>s.end) return;
    ctx.fillStyle=color;
    ctx.fillRect(horizontal(s,at),5,1,height+5);
  }
  marker(s.now,'#ffffff');
  function line(key,color,width) {
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.beginPath();
    for (let i=0;i<points.length;i++) {
      const p=points[i],x=horizontal(s,p.at),y=height+9-Math.round(height*p[key]/max);
      if (!i || (p.at>s.now && p.at!==points[i-1].at && i%2===0)) ctx.moveTo(x,y);
      else ctx.lineTo(x,y);
    }
    ctx.stroke();
  }
  if (bounds) {
    line('lo','#98ce97',1);
    line('hi','#eddf85',1);
  }
  line('R','#ffac50',3);
  line(s.comparison?'base':'M','#61c9ff',2);
  if (selected!==s.now) marker(selected,'#71f6af');
}

// At most one deferred frame. Navigation cancels it, rapid input updates
// the pending selection without building a queue of native draws.
export function frames(later,clear,now) {
  let timer=null,last=null,pending=null;
  function cancel() {
    if (timer!==null) clear(timer);
    timer=null;
    pending=null;
  }
  function request(draw) {
    pending=draw;
    if (timer!==null) return;
    const age=last===null?0:Math.max(0,now()-last);
    timer=later(()=>{
      timer=null;
      const latest=pending;
      pending=null;
      try { latest(); } finally {last=now();}
    },Math.max(1,250-age));
  }
  return {request,cancel};
}
