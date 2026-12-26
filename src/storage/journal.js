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

export function add(db, fields, at, offset, now, done) {
  db.lookup(at,function (p) {
    const d = snapshot(db.seq,fields,at,offset,now,p);
    const roll = cachedAfterAppend(db.root,d);
    db.append(d,function (page) {
      if (roll) db.root.roll = roll;
      db.root.undo = page;
      // Only a live registration can schedule a first award. Never infer
      // eligibility for a previously closed day from a later edit.
      if (at===now && db.root.since && ordinal(d.day)-ordinal(db.root.since)>=6) db.root.pendingDay=d.day;
      else delete db.root.pendingDay;
      if (db.root.since === null || d.day < db.root.since) db.root.since = d.day;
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
    delete db.root.pendingDay;
    const removed = rows.splice(i,1)[0];
    db.root.undo = null;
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
      delete db.root.pendingDay;
      db.root.undo = null;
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
    const kept = rows.filter(function (d) { return d.id !== id; });
    check(kept.length + 1 === rows.length,'Stale cursor');
    db.root.undo = null;
    db.write(page,kept,done);
  });
}

export function removeDay(db, day, confirmed, done) {
  check(confirmed === true,'Confirm deletion');
  delete db.root.pendingDay;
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
        else db.write(page,kept,step);
      });
    });
  }
  step();
}

export function clearData(db, mode, confirmed, at, offset, done) {
  check(confirmed === true,'Confirm deletion');
  const root = db.root;
  check(mode === 'history' || mode === 'all','Reset mode');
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
