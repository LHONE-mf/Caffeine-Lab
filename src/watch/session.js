import {fileQueue} from '../storage/file-queue.js';
import {transaction} from '../storage/store.js';
import {profileAt,saveProfile} from '../storage/settings.js';
import {home} from '../storage/summary.js';

export function session(file,later,clear,prefix) {
  const queue=fileQueue(file,later,clear,prefix);
  function run(u,change,next,write,fav) {
    let phase='OPEN';
    const page=u.page;
    if (page.busy || !u.live) return;
    const now=u.now();
    const offset=-new Date(now).getTimezoneOffset();
    u.release();
    page.busy=true;
    page.note=u.t(write?'writing':'wait');
    transaction(queue,write?u.seq+1:null,(db,done)=>{
      if (!write && u.seq!==undefined && db.seq!==u.seq) throw Error('Reload');
      phase='SET';
      change(db,done,now,offset,stage=>{phase=stage;});
    },(err,result,ioStage)=>{
      if (!u.live) return;
      page.busy=false;
      if(err) {
        const code=ioStage || (err.message==='Root full'?'ROOT-FULL':phase);
        const reason=fav?'F-'+code:err.message==='Calculation error'?'Calculation error':code;
        u.draw('error',u.t('error'),reason,u.t('refresh'),[[u.t('reload'),u.reload]]);
        return;
      }
      u.seq=result.seq;
      next(result.value,result.recovered);
    });
  }
  function attach(u) {
    // An older P3 journal has no frequency cache. Never make a favorite
    // wait for the full scan. Any navigation or write cancels this read.
    u.background=(action,next)=>{
      u.stopScan=()=>{queue.cancel();u.stopScan=null;};
      transaction(queue,null,action,(err,result)=>{
        u.stopScan=null;
        if (!u.live || u.screen!=='add') return;
        if (err || result.seq!==u.seq) {u.page.b2=u.t('error');return;}
        next(result.value);
      });
    };
    u.read=(action,next)=>run(u,action,next,false);
    u.reload=()=>{
      u.seq=undefined;
      u.read((db,done,now,offset)=>home(db,now,offset,(summary,hasRecords,systemic)=>done({summary,hasRecords,systemic,root:db.root,now})),show);
    };
    function show(data,recovered,message) {
      u.summary=data.summary;
      u.systemic=data.systemic;
      u.hasRecords=data.hasRecords;
      u.root=data.root;
      u.profile=profileAt(data.root,data.now);
      u.prefs=data.root.ui || {};
      u.apply();
      if (!data.root.ui && !data.root.count && !data.root.profiles.length &&
        !data.root.recipes.length && !data.root.favorites && !data.root.since) u.setup();
      else u.home(recovered?'Recovered':message);
    }
    u.write=(action,after,fav)=>run(u,(db,done,now,offset,step)=>{
      action(db,()=>{
        step('SUM');
        home(db,now,offset,(summary,hasRecords,systemic)=>{
          step('ROOT');
          done({summary,hasRecords,systemic,root:db.root,now});
        });
      },now,offset);
    },data=>{
      show(data,false,u.t('saved'));
      if (after) after();
    },true,fav);
    u.savePrefs=(profile,after)=>u.write((db,done,now)=>{
      db.root.ui=u.prefs;
      if (profile) saveProfile(db,now,profile);
      done();
    },after);
  }
  return {attach,cancel:queue.cancel};
}
