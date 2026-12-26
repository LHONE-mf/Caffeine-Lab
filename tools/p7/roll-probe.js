// Host experiment only. Use a cursor from the same generation as session.write.
import {edit,removeRecord} from '../../src/storage/journal.js';
import {localDay} from '../../src/storage/records.js';
import {unitState} from '../../src/kinetics.js';

export function correction(old,fields,probe) {
  return (db,done,now)=>{
    const state=db.root.roll;
    function finish() {
      if (probe && state && state.groups.length===1 && state.hits && state.hits.length===1 &&
          old.at<state.at && old.day<state.day &&
          (!fields || (fields.at===old.at && fields.drinkId===old.drinkId &&
            localDay(fields.at,fields.offset)<state.day))) {
        const unit=unitState(old,state.at-old.at);
        if (!unit.A && !unit.M) {
          if (!fields) state.hits[0][1]--;
          db.root.roll=state;
        }
      }
      done();
    }
    if (fields) edit(db,old.page,old.id,fields,now,finish);
    else removeRecord(db,old.page,old.id,finish);
  };
}
