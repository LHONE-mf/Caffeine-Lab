// V1 profile validation and unit conversions (B03).
export function finite(value, name) {
  if (typeof value !== 'number' || !isFinite(value)) throw new RangeError(name);
  return value;
}
function stepped(value, min, max, scale, name) {
  finite(value, name);
  const scaled = value * scale;
  if (value < min || value > max || Math.abs(scaled - Math.round(scaled)) > 1e-9) {
    throw new RangeError(name);
  }
}
export function validateKinetics(absorptionHalfLifeMinutes, eliminationHalfLifeHours) {
  stepped(absorptionHalfLifeMinutes, 1, 60, 1, 'absorptionHalfLifeMinutes');
  stepped(eliminationHalfLifeHours, 2, 24, 2, 'eliminationHalfLifeHours');
  // These bounds imply ka/ke >= 2 (C3.6a).
}
export function validateProfile(profile) {
  validateKinetics(profile.absorptionHalfLifeMinutes, profile.eliminationHalfLifeHours);
  stepped(profile.vdLitresPerKg, 0.3, 1.5, 20, 'vdLitresPerKg');
  if (profile.massKg !== null) {
    finite(profile.massKg, 'massKg');
    if (profile.massKg <= 0) throw new RangeError('massKg');
  }
}
function massFactor(unit) {
  if (unit === 'kg') return 1;
  if (unit === 'lb') return 0.45359237;
  throw new RangeError('mass unit');
}
function volumeFactor(unit) {
  if (unit === 'ml') return 1;
  if (unit === 'us fl oz') return 29.5735295625;
  throw new RangeError('volume unit');
}
export function convertMass(value, from, to) {
  finite(value, 'mass');
  if (value <= 0) throw new RangeError('mass');
  const result = value * (massFactor(from) / massFactor(to));
  finite(result, 'mass');
  if (result <= 0) throw new RangeError('mass');
  return result;
}
export function convertVolume(value, from, to) {
  finite(value, 'volume');
  if (value < 0) throw new RangeError('volume');
  const result = value * (volumeFactor(from) / volumeFactor(to));
  finite(result, 'volume');
  if (value > 0 && result === 0) throw new RangeError('volume');
  return result;
}
