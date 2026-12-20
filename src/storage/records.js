import { validateKinetics } from '../profile.js';
import { validateDose } from '../dose.js';

export function check(ok, message) {
  if (!ok) throw Error(message || 'Invalid data');
}

export function natural(n) {
  return typeof n === 'number' && n >= 0 && n <= 9007199254740991 && Math.floor(n) === n;
}

export function bytes(s) {
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 55296 && c <= 57343) {
      const next = s.charCodeAt(++i);
      check(c < 56320 && next >= 56320 && next <= 57343, 'Invalid UTF-8');
      n += 4;
    } else n += c < 128 ? 1 : c < 2048 ? 2 : 3;
  }
  return n;
}

// Check the exact serialized body, independent of property enumeration on read.
export function checksum(s) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h;
}

export function pack(key, generation, data) {
  check(natural(generation));
  const body = JSON.stringify([2,key,generation,data]);
  return '[' + body + ',' + checksum(body) + ']';
}

export function unpack(text, key) {
  check(typeof text === 'string' && bytes(text) <= 4096 && text.charAt(0) === '[');
  const cut = text.lastIndexOf(',');
  const body = text.slice(1,cut);
  check(text.slice(cut) === ',' + checksum(body) + ']', 'Checksum');
  const row = JSON.parse(body);
  check(Array.isArray(row) && row.length === 4 && row[1] === key && natural(row[2]));
  check(row[0] === 2, 'Unsupported format');
  return { seq: row[2], value: row[3] };
}

// Numeric YYYYMMDD preserves the original wall date across travel.
export function localDay(at, offset) {
  check(natural(Math.abs(at)) && typeof at === 'number');
  check(typeof offset === 'number' && natural(Math.abs(offset)) && Math.abs(offset) <= 840);
  const date = new Date(at + offset * 60000);
  const y = date.getUTCFullYear();
  check(y >= 1 && y <= 9999);
  return y * 10000 + (date.getUTCMonth()+1) * 100 + date.getUTCDate();
}

export function instant(c) {
  const month=Math.floor(c.day/100)%100,day=c.day%100;
  const d=new Date(0);
  d.setUTCFullYear(Math.floor(c.day/10000),month-1,day);
  d.setUTCHours(c.hour,c.minute,0,0);
  const at=d.getTime()-c.offset*60000;
  if (localDay(at,c.offset)!==c.day || d.getUTCHours()!==c.hour ||
      d.getUTCMinutes()!==c.minute) throw Error('Date');
  return at;
}
export function validateRecord(d) {
  check(natural(d.id) && d.id > 0 && d.day === localDay(d.at,d.offset));
  validateKinetics(d.absorptionHalfLifeMinutes,d.eliminationHalfLifeHours);
  validateDose(d);
  check(natural(d.mg) && (d.lo === null || natural(d.lo)) && (d.hi === null || natural(d.hi)));
  check(typeof d.portion === 'number' && isFinite(d.portion) && d.portion > 0);
  for (const field of ['name','source','drinkId']) check(typeof d[field] === 'string' && bytes(d[field]) > 0);
}

export function encode(d) {
  validateRecord(d);
  return [d.id,d.at,d.offset,d.day,d.mg,d.lo,d.hi,d.absorptionHalfLifeMinutes,
    d.eliminationHalfLifeHours,d.portion,d.name,d.source,d.drinkId];
}

export function decode(a) {
  check(Array.isArray(a) && a.length === 13);
  const d = { id:a[0],at:a[1],offset:a[2],day:a[3],mg:a[4],lo:a[5],hi:a[6],
    absorptionHalfLifeMinutes:a[7],eliminationHalfLifeHours:a[8],portion:a[9],
    name:a[10],source:a[11],drinkId:a[12] };
  validateRecord(d);
  return d;
}
