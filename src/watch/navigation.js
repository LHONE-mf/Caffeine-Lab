const main=['home','add','history','settings'];
export function swipeTarget(screen,direction) {
  const pos=main.indexOf(screen);
  if (direction!=='left' && direction!=='right') return null;
  if (pos<0) return direction==='right'?'back':null;
  return main[(pos+(direction==='left'?1:3))%4];
}

export function crown() {
  let owner=null;
  let previous=50;
  function release() {
    const slider=owner;
    owner=null;
    if (slider) {
      try { slider.rotation({focus:false}); } catch (e) { return false; }
    }
    return true;
  }
  function focus(page) {
    if (owner) return release();
    try {
      const slider=page.$refs.knob;
      slider.rotation({focus:true});
      owner=slider;
      return true;
    } catch (e) { return false; }
  }
  function turn(event) {
    const value=event && event.value;
    if (typeof value!=='number' || !isFinite(value) || value<0 || value>100) return 0;
    const delta=value-previous;
    previous=value;
    return owner && delta ? (delta>0?1:-1) : 0;
  }
  return {focus,release,turn};
}
