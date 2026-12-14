import {picker} from './catalog/picker.js';
import {favorite} from './catalog/library.js';
import { fileQueue } from './storage/file-queue.js';
import { transaction } from './storage/store.js';
import { add, undo } from './storage/journal.js';
import { profileAt, saveProfile } from './storage/settings.js';
import { home } from './storage/summary.js';
import { storedDose } from './dose.js';

// The page never owns the history. Only display values and the commit
// sequence survive a completed request. A failed mutation requires reload.
export function product(file, later, clear) {
  const queue = fileQueue(file,later,clear);
  const catalog=picker();
  let revision = null;
  let active = false;
  function cancel() {
    active = false;
    revision = null;
    queue.cancel();
  }
  function execute(page, action, mg, now) {
    if (page.busy) return;
    let choice=null;
    if (action!=='load') {
      if (!active || revision===null) return;
      const key=action==='add' ? (mg===60?'prev':mg===100?'save':'next') :
        action==='limit'?'portion':action==='undo'?'star':'menu';
      choice=catalog.choose(page,key);
      if (choice) {
        action=choice.action;
        if (action==='browse') return;
      }
    }
    const reading = action === 'load';
    if (reading) active = true;
    const seq = reading ? null : revision + 1;
    const offset = -new Date(now).getTimezoneOffset();
    page.busy = true;
    page.status = reading ? 'Loading...' : 'Saving...';
    transaction(queue,seq,function (db,done) {
      const profile = profileAt(db.root,now);
      function display() {
        home(db,now,offset,function (summary) {
          summary.limit = profile.dayGoal ? profile.dayGoal.value : null;
          catalog.refresh(db.root);
          done(summary);
        });
      }
      if (reading) { display(); return; }
      if (action==='star') {
        favorite(db.root,choice.id,choice.enabled);
        display();
        return;
      }
      if (action==='drink') {
        add(db,choice.fields,now,offset,now,display);
        return;
      }
      if (action === 'undo') { undo(db,display); return; }
      if (action === 'limit') {
        const previous = profile.dayGoal ? profile.dayGoal.value : 0;
        profile.dayGoal = previous >= 400 ? null : {unit:'mg',value:previous+100};
        saveProfile(db,now,profile);
        display();
        return;
      }
      const fields = storedDose(mg);
      fields.name = mg + ' mg';
      fields.drinkId = 'quick' + mg;
      fields.source = 'manual';
      fields.portion = 1;
      add(db,fields,now,offset,now,display);
    },function (error,result) {
      page.busy = false;
      catalog.reset(page);
      if (error) {
        if (error.message === 'Empty history') { page.status = 'Nothing to undo'; return; }
        revision = null;
        page.todayText = 'Today: --';
        page.remainingText = '--';
        page.thresholdText = error.message || 'Storage error';
        page.limitText = 'Limit --';
        page.status = 'Tap to reload';
        return;
      }
      revision = result.seq;
      const s = result.value;
      page.todayText = 'Today: ' + s.today + ' mg';
      page.remainingText = s.remaining > 0 && s.remaining < 1 ? '<1 mg' : Math.round(s.remaining) + ' mg';
      page.thresholdText = s.minutes === null ? '25 mg in >48h' :
        s.minutes === 0 ? 'At or below 25 mg' :
        '25 mg in ' + Math.floor(s.minutes/60) + 'h ' + (s.minutes%60) + 'm';
      page.limitText = s.limit === null ? 'Limit off' : 'Limit ' + s.limit;
      page.status = reading ? (result.recovered ? 'P3 / Recovered' : 'P3 / Ready') : 'P3 / Saved';
      if (s.limit !== null && s.today > s.limit) page.status += ' / Over';
    });
  }
  return {execute,cancel};
}
