// Disposable ACE Lite preview only. Keep the product VM, native controls,
// timers, focus and Canvas alive across the entire route.
function replay(create, steps, delay) {
  var p, files={}, reads=0, writes=0, mark=-1, i=0, selected, ticks=0;
  var real=Date.now, start=real(), base=new Date(2026,11,16,12).getTime();
  Date.now=function(){return base+real()-start;};
  function api(name) {
    if(name==='system.device') return {getInfo:function(o){o.success({language:'ru'});}};
    return {
      readText:function(o){reads++;if(files[o.uri]) o.success({text:files[o.uri]});else o.fail('missing',301);},
      writeText:function(o){writes++;files[o.uri]=o.text;o.success();}
    };
  }
  var options=create(function(o){return o;},api);
  var show=options.onShow;
  function log(s){console.warn('F07 '+s+' '+i+' '+reads+' '+writes);}
  function check(ok){if(!ok) throw Error('state');}
  function tap(k) {
    if(!p.route || p.route==='home'||p.route==='number'||k>12||(p.route==='more'&&k>=4&&k<=6)){
      p['k'+k]();return;
    }
    var n=p.idList.split(',').indexOf(String(k));
    check(n>=0);
    p['s'+n]();
  }
  function next(){
    try {
      check(++ticks<1200);
      if(p.busy){setTimeout(next,50);return;}
      var k=steps[i++];
      log(k);
      if(k==='mark'){
        check(p.intake==='Выпито сегодня 60 / 200 mg');
        mark=writes;
      } else if(k==='done'){
        check(mark===writes && p.intake==='Выпито сегодня 60 / 200 mg' && p.face==='466px');
        p.caption='F07 PASS';log('PASS');return;
      } else if(k==='plot') p.plotTap({globalX:289});
      else if(k==='turn'){
        log(p.note==='Отпустить'?'focused':'unavailable');
        p.turn({value:51});
      } else if(k==='point') selected=p.title;
      else if(k==='back'){
        check(p.title===selected);
        p.turn({value:52});
        check(p.title===selected);
      } else if(k==='range') check(p.note.indexOf('R ')===0);
      else if(k==='peak') check(p.title.indexOf('M ')===0);
      else if(k==='date') check(p.value==='20261216'||p.value==='20261217');
      else if(k==='result') check(p.note.indexOf('+80 mg')>=0);
      else if(k==='repeat'){tap(4);tap(10);tap(4);tap(10);}
      else if(k==='nextDay') base+=86400000;
      else if(k==='swipe') p.swipe({direction:'up'});
      else if(k==='exit') p.swipe({direction:'right'});

      else if(typeof k==='string') check(p.b0===k);
      else tap(k);
      setTimeout(next,k==='exit'?400:delay);
    } catch(e){p.title='F07 FAIL';log('FAIL');}
  }
  options.onShow=function(){
    if(p) return;
    p=this;
    show.call(p);
    setTimeout(next,500);
  };
  return new ViewModel(options);
}
