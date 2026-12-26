import { validateProfile } from '../profile.js';
import { check, natural } from './records.js';

export function defaults() {
  return { absorptionHalfLifeMinutes:10, eliminationHalfLifeHours:5, massKg:null,
    vdLitresPerKg:0.7, dayGoal:null, sleepGoal:null, sleep:[null,null,null,null,null,null,null] };
}

function goal(g, evening) {
  if (g === null) return;
  check(g && (g.unit === 'mg' || g.unit === 'mg/kg') && typeof g.value === 'number' &&
    isFinite(g.value) && g.value > 0, 'Invalid goal');
  if (evening && g.unit === 'mg') check(g.value >= 1);
}

function validate(p) {
  validateProfile(p);
  goal(p.dayGoal,false);
  goal(p.sleepGoal,true);
  check(Array.isArray(p.sleep) && p.sleep.length === 7);
  for (let i=0;i<7;i++) {
    const m = p.sleep[i];
    check(m === null || (natural(m) && m < 1440), 'Invalid bedtime');
  }
}

export function sameGoal(a,b) {
  return a===b || (a && b && a.unit===b.unit && a.value===b.value);
}

export function profileAt(root, at, boundary) {
  const versions = root.profiles;
  for (let i=versions.length-1;i>=0;i--) {
    const a = versions[i];
    if (a[0] <= at) {
      if (boundary) {
        // Collapse adjacent equal goals inside this profile page. The caller
        // checks the preceding page too if midnight may cross the boundary.
        const goal=a[5];
        while (i && sameGoal(goal,versions[i-1][5])) i--;
        boundary(versions[i][0]);
      }
      const p = {absorptionHalfLifeMinutes:a[1], eliminationHalfLifeHours:a[2], massKg:a[3],
        vdLitresPerKg:a[4], dayGoal:a[5], sleepGoal:a[6], sleep:a[7]};
      validate(p);
      return p;
    }
  }
  return defaults();
}

export function saveProfile(db, at, p) {
  validate(p);
  const versions = db.root.profiles;
  check(typeof at === 'number' && natural(Math.abs(at)) &&
    (!versions.length || at >= versions[versions.length-1][0]), 'Profile time');
  versions.push([at,p.absorptionHalfLifeMinutes,p.eliminationHalfLifeHours,p.massKg,
    p.vdLitresPerKg,p.dayGoal,p.sleepGoal,p.sleep]);
}
