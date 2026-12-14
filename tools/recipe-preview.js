// Run only in a disposable second preview. Exercise the compiled handlers
// with synthetic files and a deterministic timer queue in the simulator VM.
function recipePreview(createPage,graph) {
  var files, timer, page;
  function nativeModule(key) {
    if (key==='system.device') return {getInfo:function(o){o.success({language:'en'});}};
    return {
      readText:function(o){if (files[o.uri]) o.success({text:files[o.uri]}); else o.fail('missing',301);},
      writeText:function(o){files[o.uri]=o.text;o.success();}
    };
  }
  function drain() {
    var count=0;
    while (timer) {
      if (++count>100) throw Error('Timer');
      var fn=timer;
      timer=null;
      fn();
    }
  }
  function tap() {
    for (var i=0;i<arguments.length;i++) {
      page['k'+arguments[i]]();
      drain();
    }
  }
  function launch() {
    page=createPage(function(options){return options;},nativeModule,
      function(fn){timer=fn;return 1;},function(){timer=null;});
    Object.assign(page,page.data);
    page.onInit();
    page.onShow();
    drain();
  }
  function run(initial) {
    files={};
    launch();
    tap(6);
    if (initial) tap(4);
    tap(0,5,8,0,11,5);
    if (page.title!=='Today '+initial+' mg') return page.value==='SET'?'SET':'Recipe failed';
    tap(0,9,4);
    page.onDestroy();
    launch();
    if (page.title!=='Today '+initial+' mg') return 'Restart failed';
    tap(0);
    if (page.b0!=='80 mg #'+(initial?3:2)) return 'Favorite failed';
    tap(0);
    return page.title==='Today '+(initial+80)+' mg'?'PASS':'Dose failed';
  }
  if (graph) {
    files={};
    var options=createPage(function(o){return o;},nativeModule,
      function(fn,ms){
        if (ms===100) {timer=fn;return 1;}
        return setTimeout(fn,ms);
      },function(id){if (id===1) timer=null;else clearTimeout(id);});
    var show=options.onShow;
    options.onShow=function(){
      if (page) return;
      page=this;
      show.call(page);
      drain();
      tap(6,5,9);
    };
    return new ViewModel(options);
  }
  var first=run(0);
  page.onDestroy();
  var second=run(60);
  page.onDestroy();
  var data=page.data;
  data.title='Recipe '+first;
  data.value='+60 '+second;
  data.note='includes '+typeof [].includes;
  return new ViewModel({data:data,render:page.render,styleSheet:page.styleSheet});
}
