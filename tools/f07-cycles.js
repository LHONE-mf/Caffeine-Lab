// Test driver for the temporary copy only. Never restart the page between cycles.
function replay(create, mode) {
  var original=typeof mode==='number';
  var p, files={}, reads=0, writes=0, mark, live=0, high=0, fired=0, stopped=0;
  var cycle=0, i=0, plot, changed=0, focused=0, planMs=0, real=Date.now;
  var start=real(), base=new Date(2026,11,16,12).getTime();
  Date.now=function(){return base+real()-start;};
  var steps=[0,2,2,0,0,11,3,2,5,11,4,2,3,0,0,11,7,12,4,'mark',12,9,'plan','check',10,'back'];
  function api(name){
    if(name==='system.device') return {getInfo:function(o){o.success({language:'ru'});}};
    return {
      readText:function(o){reads++;if(files[o.uri]) o.success({text:files[o.uri]});else o.fail('missing',301);},
      writeText:function(o){writes++;files[o.uri]=o.text;o.success();}
    };
  }
  function later(fn,ms){
    high=Math.max(++live,high);
    return setTimeout(function(){live--;fired++;fn();},ms);
  }
  function clear(id){live--;stopped++;clearTimeout(id);}
  var options=create(function(o){return o;},api,later,clear),show=options.onShow;
  function log(s){
    console.warn(['F07',s,cycle,i,reads,writes,live,high,fired,stopped,changed,focused,planMs].join(' '));
  }
  function check(ok){if(!ok) throw Error('state');}
  function tap(k) {
    if(!p.route||p.route==='home'||p.route==='number'||k>12||(p.route==='more'&&k>=4&&k<=6)){
      p['k'+k]();return;
    }
    var n=p.idList.split(',').indexOf(String(k));
    check(n>=0);
    p['s'+n]();
  }
  function next(){
    try {
      if(p.busy){setTimeout(next,50);return;}
      var k=steps[i++];
      if(k==='mark'){
        check(p.intake==='Выпито сегодня 60 / 200 mg');
        mark=writes;
        plot=p.$refs.plot;
      } else if(k==='plan'){
        check(p.chart==='128px');
        log('before');
        var t=real();
        tap(12);
        planMs=real()-t;
        log('after');
      } else if(k==='check'){
        check(p.chart==='0px' && writes===mark);
        log('plan');
      } else if(k==='back'){
        check(p.chart==='128px' && writes===mark);
        if(p.$refs.plot!==plot){changed++;plot=p.$refs.plot;}
        log('back');
        if(mode==='transport'||mode==='cursor'){
          // One graph, 8 checkpoints of 20 steps each. No menu or reload.
          steps=[];
          if(cycle++<8){
            for(var n=0;n<20;n++) steps.push(13+n%2);
            steps.push(-1,-1,-1,-1,'back');
          } else if(mode==='cursor'){
            steps=[0,'plot',-1,'cursorTap',14,-1,'cursorPlus',16,'turn',-1,'cursorTurn',10,'done'];
          } else steps=[10,-1,-1,-1,-1,-1,-1,-1,'done'];
        } else if(++cycle>(original?mode:40)) steps=[10,'done'];
        else if(original){
          steps=[0,0,0,'plot',14,13];
          if(cycle%2) steps.push(16,'turn');
          steps=steps.concat([4,10,4,2,4,3,10,4,1,11,4,4,'plan','check',10,'back']);
        } else {
          var old=mode==='prior', quiet=mode==='plain', m=old?-1:4;
          steps=[0,0,0,'plot',14,13,quiet?-1:16,quiet?14:'turn',m,old?-1:10,
            m,2,m,3,10,m,1,11,m,old?11:4,'plan','check',10,'back'];
          if(mode==='idle'||mode==='points'){
            for(var j=0;j<23;j++) steps[j]=mode==='points'&&j<13?13+j%2:-1;
          }
        }
        i=0;
      } else if(k==='plot') p.plotTap({globalX:289});
      else if(k==='turn'){
        if(p.note==='Отпустить') focused++;
        p.turn({value:(original?cycle%4===1:cycle%2)?51:50});
      } else if(typeof k==='string' && k.indexOf('cursor')===0){
        log(k);
      } else if(k==='done'){
        check(writes===mark && p.intake==='Выпито сегодня 60 / 200 mg' && p.face==='466px');
        p.caption='F07 PASS';log('PASS');return;
      } else if(k!==-1) tap(k);
      setTimeout(next,original?340:310);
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
