// A simple first-order elimination model. Amounts in mg; timestamps in ms.
export const DEFAULT_HALF_LIFE_HOURS = 5;
const HOUR_MS = 3600000;
function positive(value, name) {
  if (!(typeof value === 'number' && isFinite(value)) || value <= 0) throw new RangeError(name);
}
function timestamp(value) {
  if (!(typeof value === 'number' && isFinite(value))) throw new RangeError('timestamp');
}
export function remainingMg(doses, now, halfLifeHours) {
  if (halfLifeHours === undefined) halfLifeHours = DEFAULT_HALF_LIFE_HOURS;
  timestamp(now);
  positive(halfLifeHours, 'halfLifeHours');
  return doses.reduce((total, dose) => {
    positive(dose.mg, 'dose.mg');
    timestamp(dose.at);
    if (dose.at > now) return total;
    return total + dose.mg * Math.pow(0.5, (now - dose.at) / HOUR_MS / halfLifeHours);
  }, 0);
}
export function consumedMg(doses, start, end) {
  timestamp(start); timestamp(end);
  if (end < start) throw new RangeError('interval');
  return doses.reduce((total, dose) => {
    positive(dose.mg, 'dose.mg'); timestamp(dose.at);
    return total + (dose.at >= start && dose.at < end ? dose.mg : 0);
  }, 0);
}
export function hoursUntilBelow(doses, now, thresholdMg, halfLifeHours) {
  if (halfLifeHours === undefined) halfLifeHours = DEFAULT_HALF_LIFE_HOURS;
  positive(thresholdMg, 'thresholdMg');
  const current = remainingMg(doses, now, halfLifeHours);
  return current <= thresholdMg ? 0 : halfLifeHours * Math.log(current / thresholdMg) / Math.LN2;
}
