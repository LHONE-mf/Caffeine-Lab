// Inject only into a disposable simulator copy. No network or personal files.
function watchProbe(create,lang,steps,touch) {
  var ready=false,files={},timer,page,fail=false,now=new Date(2026,11,15,12).getTime();
  Date.now=function(){return now;};
  function api(name) {
    if(name==='system.device') return {getInfo:function(o){o.success({language:lang});}};
    return {
      readText:function(o){if(files[o.uri]) o.success({text:files[o.uri]});else o.fail('missing',301);},
      writeText:function(o){if(ready) console.warn('TOUCH write');if(fail) o.fail('full',302);else {files[o.uri]=o.text;o.success();}}
    };
  }
  var options=create(function(o){return o;},api,function(fn,ms){
    if(ms===100 && !ready){timer=fn;return 1;}
    return {handle:setTimeout(fn,ms)};
  },function(id){if(id===1) timer=null;else clearTimeout(id.handle);});
  function drain() {
    var count=0;
    while(timer) {
      if(++count>300) throw Error('timer');
      var fn=timer;
      timer=null;
      fn();
    }
  }
  function tap(k) {
    if(page.route==='home'||page.route==='number'||(page.route==='more'&&k>=4&&k<=6)) {
      page['k'+k]();return;
    }
    var i=page.idList.split(',').indexOf(String(k));
    if(i<0 && page.pager){page.s11();i=page.idList.split(',').indexOf(String(k));}
    if(i<0) throw Error('Missing '+page.route+' '+k);
    page['s'+i]();
  }
  if(touch) {
    Object.keys(options).forEach(function(key){
      if((key[0]!=='s' && key[0]!=='k') || !(key[1]>='0' && key[1]<='9')) return;
      var handler=options[key];
      options[key]=function(event){
        if(ready) console.warn('TOUCH '+key);
        return handler.call(this,event);
      };
    });
  }
  var show=options.onShow;
  options.onShow=function(){
    if(page) return;
    page=this;
    show.call(page);
    if(steps[0]==='hold') return;
    drain();
    var pending=false;
    for(var i=0;i<steps.length;i++){
      var k=steps[i];
      if(k==='5h') now+=18000000;
      else if(k==='minute') now+=60000;
      else if(k==='pending') pending=true;
      else if(k==='fail') fail=true;
      else if(k==='point') page.plotTap({globalX:289});
      else if(k==='next') page.s11();
      else tap(k);
      if(!pending) drain();
    }
    ready=!!touch;
  };
  return new ViewModel(options);
}
