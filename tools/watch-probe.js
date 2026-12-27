// Inject only into a disposable simulator copy. No network or personal files.
function watchProbe(create,lang,steps,touch) {
  var ready=false,files={},timer,page,fail=false,readFail=false,now=new Date(2026,11,15,12).getTime();
  Date.now=function(){return now;};
  function api(name) {
    if(name==='system.device') return {getInfo:function(o){o.success({language:lang});}};
    return {
      readText:function(o){if(readFail) o.fail("blocked",302);else if(files[o.uri]) o.success({text:files[o.uri]});else o.fail('missing',301);},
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
  function seedAwards() {
    Object.keys(files).forEach(function(key){
      if (key.slice(-8)!=='6_a.json' && key.slice(-8)!=='6_b.json') return;
      var row=JSON.parse(files[key])[0];
      row[3].awards=[{type:'regularity',level:7,day:20261214}];
      var body=JSON.stringify(row), hash=5381;
      for(var i=0;i<body.length;i++) hash=((hash*33)^body.charCodeAt(i))>>>0;
      files[key]='['+body+','+hash+']';
    });
  }
  function tap(k) {
    if(k===16 && page.route==='history'){page.k16();return;}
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
      if(Array.isArray(k)) now=new Date(2026,11,k[0],k[1],k[2]).getTime();
      else if(k==='5h') now+=18000000;
      else if(k==='dayLater') now+=86400000;
      else if(k==='weekEarlier') now-=691200000;
      else if(k==='weekLater') now+=691200000;
      else if(k==='awardsSeed') seedAwards();
      else if(k==='readFail') readFail=true;
      else if(k==='markStats') console.warn('P6 '+page.route+' '+page.value+' '+page.note+' '+page.line0);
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
