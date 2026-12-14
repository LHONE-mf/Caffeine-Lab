import {directMg,validateDose} from '../dose.js';

export const methods=['espresso','filter','press','turkish','moka','cup','aeropress','cold'];
function fraction(n) {
  if (directMg(n)>1) throw Error('Fraction');
  return n;
}
function coefficient(x) {
  validateDose({mg:x.value,lo:x.lo,hi:x.hi});
  fraction(x.value);
  if (x.hi!==null) fraction(x.hi);
  return x;
}
function blend(r) {
  const x=fraction(r.arabicaShare);
  if (x===0) return coefficient(r.robusta);
  if (x===1) return coefficient(r.arabica);
  const a=coefficient(r.arabica), b=coefficient(r.robusta);
  function mix(k) {
    return a[k]===null || b[k]===null ? null : x*a[k]+(1-x)*b[k];
  }
  return {value:mix('value'),lo:mix('lo'),hi:mix('hi')};
}

// Values are fractions, not percentages. Defer rounding until registration.
export function coffee(r) {
  const instant=r.method==='instant';
  if (!instant && methods.indexOf(r.method)<0) throw Error('Method');
  if (instant && r.eta!==undefined) throw Error('Instant');
  const eta=instant ? {value:1,lo:1,hi:1} : coefficient(r.eta);
  if (['arabica','robusta','blend','decaf','unknown'].indexOf(r.kind)<0) throw Error('Beans');
  const w=r.kind==='blend' && r.w===undefined ? blend(r) : coefficient(r.w);
  let f=r.fraction===undefined ? 1 : fraction(r.fraction);
  if (r.drankMl!==undefined || r.totalMl!==undefined) {
    if (r.fraction!==undefined) throw Error('Two portions');
    f=fraction(directMg(r.drankMl)/directMg(r.totalMl));
  }
  function dose(k) {
    if (w[k]===null || eta[k]===null) return null;
    return directMg(1000*directMg(r.grams)*w[k]*eta[k]*f);
  }
  return {mg:dose('value'),lo:dose('lo'),hi:dose('hi')};
}
