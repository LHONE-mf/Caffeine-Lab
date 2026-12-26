import {run,sample} from './journal-host.js';
import {add} from '../src/storage/journal.js';
import {defaults,saveProfile} from '../src/storage/settings.js';

export const now=Date.UTC(2025,11,31,12);
export const awards=[{type:'regularity',level:7,day:20250107}];

// In New York these UTC slots stay on the same local day, including
// both 01:30s in November and the skipped hour in March.
export function longLog(size) {
  const files=new Map();
  for (let i=0;i<size;i++) {
    const slot=i%5;
    const at=Date.UTC(2025,11,31-Math.ceil((size-i)/5),[5,6,7,17,27][slot],30);
    const mg=20*slot;
    const dose={...sample(i+1,at),mg,lo:mg,hi:mg};
    run(files,i+1,(db,done)=>add(db,dose,at,-new Date(at).getTimezoneOffset(),now,done));
  }
  run(files,size+1,(db,done)=>{
    db.root.ui={};
    if (size) {
      db.root.awards=awards;
      saveProfile(db,Date.UTC(2025,6,1),{...defaults(),dayGoal:{unit:'mg',value:200}});
    }
    done();
  });
  return files;
}
