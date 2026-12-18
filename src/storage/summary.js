import { HOUR, unitState } from '../kinetics.js';
import { check, localDay } from './records.js';

// A and M are sufficient statistics for each pair of half-lives (C2).
// Transport the existing M only by elimination. Absorption applies to A.
function advance(group, elapsed) {
  const unit = unitState(group,elapsed);
  const old = group.A;
  group.A = old * unit.A;
  group.M = group.M * Math.exp(-Math.LN2 * (elapsed/HOUR) /
    group.eliminationHalfLifeHours) + old * unit.M;
}

function fresh() { return {at:null, day:null, today:0, count:0, groups:[], hits:[]}; }

export function include(state, d) {
  if (state.at === null || state.at < d.at) {
    for (let i=0;i<state.groups.length;i++) advance(state.groups[i],d.at-state.at);
    state.at = d.at;
  }
  if (state.day === null || d.day > state.day) {
    state.day = d.day;
    state.today = 0;
    state.count = 0;
  }
  if (d.day === state.day) { state.today += d.mg; state.count++; }
  // Optional derived counts. Older roots have no hits, never count a suffix
  // as the entire history. Keep metadata bounded even for deleted recipes.
  if (state.hits) {
    let found=false;
    for (let k=0;k<state.hits.length;k++) {
      const pair=state.hits[k];
      if (pair[0]===d.drinkId) { pair[1]++;found=true;break; }
    }
    if (!found) {
      if (state.hits.length>=32 || d.drinkId.length>32) delete state.hits;
      else state.hits.push([d.drinkId,1]);
    }
  }
  const a = d.absorptionHalfLifeMinutes, e = d.eliminationHalfLifeHours;
  let group;
  for (let i=0;i<state.groups.length;i++) {
    const item = state.groups[i];
    if (item.absorptionHalfLifeMinutes === a && item.eliminationHalfLifeHours === e) {
      group = item;
      break;
    }
  }
  if (!group) {
    group = {absorptionHalfLifeMinutes:a,eliminationHalfLifeHours:e,A:0,M:0};
    state.groups.push(group);
  }
  const unit = unitState(d,state.at-d.at);
  group.A += d.mg * unit.A;
  group.M += d.mg * unit.M;
  check(isFinite(group.A) && isFinite(group.M),'Calculation error');
  return state;
}

export function daily(db, day, done) {
  let id = 0;
  let mg = 0;
  let count = 0;
  function step() {
    if (id === db.root.count) { done({mg,count}); return; }
    const page = id++;
    db.info(page,function (entry) {
      if (entry[0] !== Math.floor(day/100)) { step(); return; }
      db.read(page,function (rows) {
        for (let i=0;i<rows.length;i++) {
          if (rows[i].day === day) { mg += rows[i].mg; count++; }
        }
        step();
      });
    });
  }
  step();
}

export function rebuildSummary(db, done) {
  const state = fresh();
  let id = 0;
  function step() {
    if (id === db.root.count) { done(state); return; }
    db.read(id++,function (rows) {
      for (let i=0;i<rows.length;i++) include(state,rows[i]);
      step();
    });
  }
  step();
}

export function summaryAt(state, now, today) {
  check(state.at === null || state.at <= now,'Calculation error');
  function remaining(minutes) {
    let mg = 0;
    for (let i=0;i<state.groups.length;i++) {
      const g = state.groups[i];
      const elapsed = now - state.at + minutes*60000;
      mg += g.A * unitState(g,elapsed).R +
        g.M * Math.exp(-Math.LN2 * (elapsed/HOUR) / g.eliminationHalfLifeHours);
    }
    check(isFinite(mg),'Calculation error');
    return mg;
  }
  const r = remaining(0);
  let minutes = 0;
  if (r > 25) {
    let low = 0;
    minutes = 2880;
    if (remaining(minutes) > 25) minutes = null;
    else while (minutes-low > 1) {
      const mid = Math.floor((low+minutes)/2);
      if (remaining(mid) <= 25) minutes = mid;
      else low = mid;
    }
  }
  return {today,remaining:r,minutes};
}

export function home(db, now, offset, done) {
  const day = localDay(now,offset);
  function show(state,rows) {
    if (state.groups.length <= 8 && db.root.count) db.root.roll = state;
    function finish(mg) {
      const result=summaryAt(state,now,mg);
      let systemic=0;
      for (let k=0;k<state.groups.length;k++) {
        const group=state.groups[k];
        const elapsed=now-state.at;
        systemic+=group.A*unitState(group,elapsed).M+
          group.M*Math.exp(-Math.LN2*(elapsed/HOUR)/group.eliminationHalfLifeHours);
      }
      done(result,state.at!==null,systemic,db.root.count===0?[]:rows);
    }
    if (state.day === day) finish(state.today);
    else if (state.day === null || day > state.day) finish(0);
    else daily(db,day,function (result) { finish(result.mg); });
  }
  if (!db.root.roll || db.root.count === 0) rebuildSummary(db,show);
  else db.read(db.root.count-1,function (rows) { show(db.root.roll,db.root.count===1?rows:null); });
}

export function cachedAfterAppend(root, d) {
  if (root.count && !root.roll) return null;
  const state = include(root.roll || fresh(),d);
  return state.groups.length <= 8 ? state : null;
}
