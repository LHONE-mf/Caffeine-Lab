import { directMg, validateDose } from './dose.js';
import { finite } from './profile.js';
import { unitState } from './kinetics.js';
import { remainingRange } from './range.js';

function limit(goal, massKg, evening) {
  if (goal === null) return { reason: 'disabled' };
  let mg = directMg(goal.value);
  if (goal.unit === 'mg/kg') {
    if (massKg === null) return { reason: 'missing-mass' };
    if (finite(massKg, 'mass') <= 0) throw new RangeError('mass');
    mg = finite(mg * massKg, 'goal');
  } else if (goal.unit !== 'mg') throw new RangeError('goal unit');
  if (evening && mg < 1) throw new RangeError('sleep goal');
  return { mg };
}

function allowance(goal, central, upper, factor, conservative, limited) {
  const warning = central > goal;
  if (conservative && upper === null) return { reason: 'unknown-upper', warning };
  const diff = goal - (conservative ? upper : central);
  const mg = finite(Math.max(0, diff) / factor, 'budget');
  return { mg: Math.floor(mg), excess: Math.max(0, -diff), warning, limited: conservative && limited };
}

// The caller selects entries by stored local date. No residual cutoff here.
function dailyBudget(day, goal, conservative) {
  if (goal.reason) return goal;
  let mg = 0;
  let upper = 0;
  for (let i = 0; i < day.length; i++) {
    const d = day[i];
    validateDose(d);
    mg = finite(mg + d.mg, 'day');
    if (d.hi === null) upper = null;
    else if (upper !== null) upper = finite(upper + d.hi, 'day upper');
  }
  return allowance(goal.mg, mg, upper, 1, conservative, false);
}

function eveningBudget(plan, goal, conservative) {
  if (goal.reason) return goal;
  if (plan.sleepAt === null) return { reason: 'missing-sleep' };
  const delay = finite(plan.sleepAt, 'sleep') - finite(plan.at, 'at');
  if (delay < 0) throw new RangeError('sleep before intake');
  const g = unitState(plan.profile, delay).R;
  const r = remainingRange(plan.history, plan.sleepAt);
  return allowance(goal.mg, r.mg, r.unknownUpper ? null : r.hi, g, conservative, r.limited);
}

function combined(day, evening) {
  if (day.reason === 'disabled') return evening;
  if (evening.reason === 'disabled') return day;
  if (day.reason || evening.reason) return { reason: day.reason || evening.reason };
  return { mg: Math.min(day.mg, evening.mg), limited: day.limited || evening.limited };
}

export function budgets(plan, conservative) {
  if (typeof conservative !== 'boolean') throw new RangeError('mode');
  finite(plan.at, 'at');
  for (let i = 0; i < plan.history.length; i++) {
    if (finite(plan.history[i].at, 'dose.at') > plan.at) throw new RangeError('future history');
  }
  const day = dailyBudget(plan.day, limit(plan.dayGoal, plan.massKg, false), conservative);
  const evening = eveningBudget(plan, limit(plan.sleepGoal, plan.massKg, true), conservative);
  return { day, evening, total: combined(day, evening) };
}

// Preserve the central forecast even when Q3 prevents an upper scenario.
export function forecast(history, drink, at) {
  validateDose(drink);
  const base = remainingRange(history, at);
  const g = unitState(drink, at - finite(drink.at, 'intake')).R;
  const mg = finite(base.mg + drink.mg * g, 'forecast');
  if (base.unknownUpper || (drink.hi === null && at >= drink.at)) {
    return { mg, reason: 'unknown-upper' };
  }
  const hi = at < drink.at ? base.hi : finite(base.hi + drink.hi * g, 'upper');
  return { mg, hi, limited: base.limited };
}
