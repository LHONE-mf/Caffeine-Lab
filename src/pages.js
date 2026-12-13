import { bytes, check, decode, encode, pack } from './records.js';

// Index blocks contain at most 48 [month, signed generation, hash, max id, max UTC]
// descriptors. A negative generation selects the other physical slot.
export const WIDTH = 48;
export function monthOf(d) { return Math.floor(d.day / 100); }

export function pageText(key, seq, rows) {
  const values = [];
  for (let i=0; i<rows.length; i++) {
    check(monthOf(rows[i]) === monthOf(rows[0]), 'Mixed months');
    values.push(encode(rows[i]));
  }
  return pack(key,seq,values);
}

export function readRows(values, month) {
  check(Array.isArray(values));
  const rows = [];
  for (let i=0; i<values.length; i++) {
    const d = decode(values[i]);
    check(monthOf(d) === month);
    rows.push(d);
  }
  return rows;
}

export function fits(key, seq, rows) {
  const n = bytes(pageText(key,seq,rows));
  if (rows.length === 1) check(n <= 4096, 'Record too big');
  return n <= 3072 || rows.length === 1;
}

export function describe(rows, generation, hash) {
  let last = 0;
  let latest = null;
  for (let i=0; i<rows.length; i++) {
    last = Math.max(last,rows[i].id);
    if (latest === null || rows[i].at > latest) latest = rows[i].at;
  }
  return [rows.length ? monthOf(rows[0]) : 0, generation, hash, last, latest];
}
