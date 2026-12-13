import { finite, validateProfile, validateKinetics } from './profile.js';
import { directMg } from './dose.js';

export const HOUR = 3600000;

// Stable 1 - exp(-x) near zero without assuming Lite supports Math.expm1.
function absorbed(x) {
  if (x < 0.001) return x * (1 - x * (0.5 - x * (1 / 6 - x / 24)));
  return 1 - Math.exp(-x);
}

export function unitState(profile, elapsedMs) {
  const absorption = profile.absorptionHalfLifeMinutes;
  const elimination = profile.eliminationHalfLifeHours;
  validateKinetics(absorption, elimination);
  const t = finite(elapsedMs, 'elapsed') / HOUR;
  if (t < 0) return { A: 0, M: 0, R: 0 };
  const ka = Math.LN2 * 60 / absorption;
  const ke = Math.LN2 / elimination;
  const A = Math.exp(-ka * t);
  const M = Math.exp(-ke * t) * (ka / (ka - ke)) * absorbed((ka - ke) * t);
  return { A, M, R: A + M };
}

export function doseState(dose, at) {
  const mg = directMg(dose.mg);
  const unit = unitState(dose, finite(at, 'at') - finite(dose.at, 'dose.at'));
  return { A: unit.A * mg, M: unit.M * mg, R: finite(unit.R * mg, 'R') };
}

export function totalState(doses, at) {
  finite(at, 'at');
  let A = 0;
  let M = 0;
  for (let i = 0; i < doses.length; i++) {
    const state = doseState(doses[i], at);
    A += state.A;
    M += state.M;
  }
  return { A, M, R: finite(A + M, 'R') };
}

export function relativeState(doses, at, profile) {
  validateProfile(profile);
  const state = totalState(doses, at);
  if (profile.massKg === null) return { reason: 'missing-mass' };
  const litres = finite(profile.massKg * profile.vdLitresPerKg, 'litres');
  return {
    mgPerKg: finite(state.R / profile.massKg, 'mg/kg'),
    mgPerLitre: finite(state.M / litres, 'mg/l')
  };
}
