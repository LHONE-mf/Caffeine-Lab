import { localDay } from '../storage/records.js';
import { ordinal } from '../storage/periods.js';
import { chartSeries } from '../statistics/chart.js';
import {list,favorite} from '../catalog/library.js';
import {saveRecipe,removeRecipe} from '../catalog/recipes.js';
import {coffee,methods} from '../catalog/coffee.js';
import {fileQueue} from '../storage/file-queue.js';
import {transaction} from '../storage/store.js';
import {profileAt,saveProfile} from '../storage/settings.js';
import {home} from '../storage/summary.js';
import {breakdown} from '../statistics/drinks.js';
import {readStatistics} from '../storage/statistics.js';

const drinkBook={list,favorite,saveRecipe,removeRecipe,coffee,methods};

export function session(file,later,clear,prefix) {
  const queue=fileQueue(file,later,clear,prefix);
  function run(u,change,next,write,fav) {
    let phase='OPEN';
    const page=u.page;
    if (page.busy || !u.live) return;
    if (write && u.now()>=u.swiped && u.now()-u.swiped<300) return;
    const now=u.now();
    const offset=-new Date(now).getTimezoneOffset();
    u.release();
    page.busy=true;
    page.note=u.t(write?'writing':'wait');
    if (u.screen==='home') page.hint=page.note;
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
    u.drinkBook=drinkBook;
    u.chartSeries=chartSeries;
    // The home chart and legacy frequency scan yield immediately to input.
    u.background=(action,next,failed)=>{
      if (u.stopScan) u.stopScan();
      const screen=u.screen;
      u.stopScan=()=>{queue.cancel();u.stopScan=null;};
      transaction(queue,null,action,(err,result)=>{
        u.stopScan=null;
        if (!u.live || u.screen!==screen) return;
        if (err || result.seq!==u.seq) {failed();return;}
        next(result.value);
      });
    };
    u.read=(action,next)=>run(u,action,next,false);
    u.statistics=({period,next,failed,drinks,include,chart})=>{
      const now=u.now();
      const result=drinks && breakdown(u.lang);
      u.background((db,done)=>readStatistics(db,{
        period,now,chart,goals:!chart && !drinks,offset:-new Date(now).getTimezoneOffset(),include:result?result.include:include
      },data=>{
        if (result) data.drinks=result.finish();
        done(data);
      }),next,failed);
    };
    // After the first home read. Like the dashboard this scan yields to
    // navigation. Only an earned, unissued key starts a write transaction.
    let checked=false;
    u.checkAwards=()=>{
      u.checkAwards=null;
      const day=u.root.pendingDay, now=u.now();
      const today=localDay(now,-new Date(now).getTimezoneOffset());
      if (!day || (u.root.pendingFrom || day)>=today) return;
      const until=Math.min(ordinal(day)+1,ordinal(today));
      const issued=u.root.awards.slice();
      let first=ordinal(u.root.pendingFrom || day);
      u.background((db,done)=>{
        // Each window includes up to 364 prior dates for the longest level.
        function scan() {
          if (first>=until) { done();return; }
          const end=Math.min(first+365,until);
          readStatistics(db,{period:'week',now:end*86400000,offset:0,massAt:now,first,visit:u.awardScan(first,issued)},
            ()=>{first=end;scan();});
        }
        scan();
      },()=>{
        checked=day<today;
        if (issued.length===u.root.awards.length) return;
        run(u,(db,done)=>{
          db.root.awards=issued;
          if (checked) delete db.root.pendingDay;
          delete db.root.pendingFrom;
          done(db.root);
        },root=>{u.root=root;u.home(u.t('awards'));},true);
      },()=>{u.page.hint=u.t('error');});
    };
    function loadHome(db,done,now,offset,stage) {
      home(db,now,offset,(summary,hasRecords,systemic,rows)=>{
        if (stage) stage('ROOT');
        done({summary,hasRecords,systemic,rows,root:db.root,now});
      });
    }
    u.reload=()=>{
      u.seq=undefined;
      u.read((db,done,now,offset)=>loadHome(db,done,now,offset),show);
    };
    function show(data,recovered,message) {
      u.summary=data.summary;
      u.snapshot={now:data.now,rows:data.rows};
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
      // Only a new live registration sets pendingDay again. Carry its
      // interrupted predecessor across the same commit, never across edits.
      const root=db.root;
      const first=root.pendingFrom || root.pendingDay;
      if (first && first<localDay(now,offset)) {
        delete root.pendingDay;
        delete root.pendingFrom;
      }
      action(db,()=>{
        if (!checked && root.pendingDay && first<root.pendingDay) root.pendingFrom=first;
        checked=false;
        step('SUM');
        loadHome(db,done,now,offset,step);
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
