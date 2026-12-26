import { ordinal } from './periods.js';
import { cachedAfterAppend } from './summary.js';
import { check, localDay } from './records.js';
import { defaults, saveProfile } from './settings.js';
import { monthOf, fits } from './pages.js';

function snapshot(id, fields, at, offset, now, p) {
  check(typeof now === 'number' && isFinite(now) && at <= now, 'Future intake');
  return { id,at,offset,day:localDay(at,offset),mg:fields.mg,lo:fields.lo,hi:fields.hi,
    absorptionHalfLifeMinutes:p.absorptionHalfLifeMinutes, eliminationHalfLifeHours:p.eliminationHalfLifeHours,
    portion:fields.portion,name:fields.name,source:fields.source,drinkId:fields.drinkId };
}

// Do not award a closed day for the first time after rewriting its facts.
// A change confined to today cannot alter an earlier completed streak.
function revise(db,day) {
  db.root.undo=null;
  if (day<db.today) {
    delete db.root.pendingFrom;
    if (db.root.pendingDay<db.today) delete db.root.pendingDay;
  }
}

export function add(db, fields, at, offset, now, done) {
  db.lookup(at,function (p) {
    const d = snapshot(db.seq,fields,at,offset,now,p);
    const roll = cachedAfterAppend(db.root,d);
    db.append(d,function (page) {
      if (roll) db.root.roll = roll;
      const root=db.root;
      if (at!==now) revise(db,d.day);
      else if (root.since && ordinal(d.day)-ordinal(root.since)>=6) {
        if (root.pendingDay<d.day && !root.pendingFrom) root.pendingFrom=root.pendingDay;
        root.pendingDay=d.day;
      }
      root.undo=page;
      if (root.since === null || d.day < root.since) root.since = d.day;
      done(d);
    });
  });
}

// An index identifies one candidate per page. Only the winning page is decoded.
function last(db, byTime, next) {
  const key = byTime ? 4 : 3;
  let best = null;
  let page = -1;
  function scan(id) {
    if (id < 0) {
      check(page >= 0,'Empty history');
      db.read(page,function (rows) {
        let winner = 0;
        for (let i=1;i<rows.length;i++) {
          const a = rows[i], b = rows[winner];
          if (byTime && a.at !== b.at ? a.at > b.at : a.id > b.id) winner = i;
        }
        next(page,rows,winner);
      });
      return;
    }
    db.info(id,function (entry) {
      if (entry[3] && (best === null || entry[key] > best)) {
        page = id;
        best = entry[key];
      }
      scan(id-1);
    });
  }
  if (!byTime && db.root.undo !== undefined && db.root.undo !== null) {
    const id = db.root.undo;
    db.read(id,function (rows) {
      let pos = 0;
      for (let i=1;i<rows.length;i++) if (rows[i].id > rows[pos].id) pos=i;
      next(id,rows,pos);
    });
  } else scan(db.root.count-1);
}

export function repeat(db, now, offset, done) {
  last(db,true,function (page,rows,i) { add(db,rows[i],now,offset,now,done); });
}

export function undo(db, done) {
  last(db,false,function (page,rows,i) {
    const removed = rows.splice(i,1)[0];
    revise(db,removed.day);
    db.write(page,rows,function () { done(removed); });
  });
}

// Callers pass the page cursor and stable id. A stale cursor cannot edit a
// different row. Supply the entire replacement snapshot from the editor.
export function edit(db, page, id, fields, now, done) {
  db.read(page,function (rows) {
    let i = 0;
    while (i < rows.length && rows[i].id !== id) i++;
    check(i < rows.length,'Stale cursor');
    const old = rows[i];
    function replace(p) {
      const d = snapshot(id,fields,fields.at,fields.offset,now,p);
      revise(db,Math.min(old.day,d.day));
      if (db.root.since === null || d.day < db.root.since) db.root.since = d.day;
      rows[i] = d;
      if (monthOf(old) === monthOf(d) && fits('d'+page,db.seq,rows)) {
        db.write(page,rows,done);
      } else {
        rows.splice(i,1);
        db.write(page,rows,function () { db.append(d,done); });
      }
    }
    if (fields.at === old.at) replace(old);
    else db.lookup(fields.at,replace);
  });
}

export function removeRecord(db, page, id, done) {
  db.read(page,function (rows) {
    const kept = rows.filter(d=>{
      if (d.id!==id) return true;
      revise(db,d.day);
      return false;
    });
    check(kept.length + 1 === rows.length,'Stale cursor');
    db.write(page,kept,done);
  });
}

export function removeDay(db, day, confirmed, done) {
  check(confirmed === true,'Confirm deletion');
  db.root.undo = null;
  let id = 0;
  function step() {
    if (id === db.root.count) { done(); return; }
    const page = id++;
    db.info(page,function (entry) {
      if (entry[0] !== Math.floor(day/100)) { step(); return; }
      db.read(page,function (rows) {
        const kept = rows.filter(function (d) { return d.day !== day; });
        if (kept.length === rows.length) step();
        else { revise(db,day);db.write(page,kept,step); }
      });
    });
  }
  step();
}

export function clearData(db, mode, confirmed, at, offset, done) {
  check(confirmed === true,'Confirm deletion');
  const root = db.root;
  check(mode === 'history' || mode === 'all','Reset mode');
  delete root.pendingFrom;
  delete root.pendingDay;
  delete root.roll;
  root.purge = root.count;
  root.count = 0;
  root.blocks = [];
  root.undo = null;
  root.since = localDay(at,offset);
  if (mode === 'all') {
    root.clearProfiles = (root.archived || []).length;
    root.archived = [];
    root.profiles = [];
    root.recipes = [];
    delete root.favorites;
    root.awards = [];
  }
  done();
}

export function resetProfile(db, at, confirmed, done) {
  check(confirmed === true,'Confirm reset');
  saveProfile(db,at,defaults());
  done();
}
