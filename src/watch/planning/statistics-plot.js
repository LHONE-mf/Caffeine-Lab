export function paintStatistics(ctx,points,selected,bars,color) {
  const count=points.length;
  const step=240/Math.max(1,count);
  let max=1;
  for(let i=0;i<count;i++) max=Math.max(max,points[i].recordedMg);
  ctx.fillStyle='#111216';
  ctx.fillRect(0,0,256,128);
  ctx.fillStyle=color;
  ctx.strokeStyle=color;
  ctx.lineWidth=2;
  ctx.beginPath();
  let joined=false;
  for(let i=0;i<count;i++) {
    const point=points[i];
    if(!point.observedDays) {joined=false;continue;}
    const x=8+(i+0.5)*step, h=Math.max(1,Math.round(point.recordedMg*105/max));
    if(bars) ctx.fillRect(x-step/3,115-h,step*2/3,h);
    else if(joined) ctx.lineTo(x,115-h);
    else ctx.moveTo(x,115-h);
    if(!bars) ctx.fillRect(x-1,114-h,3,3);
    joined=true;
  }
  if(!bars) ctx.stroke();
  ctx.fillStyle='#fff';
  if(count) ctx.fillRect(8+(selected+0.5)*step-1,119,2,5);
}
