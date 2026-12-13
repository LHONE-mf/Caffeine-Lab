import { bytes, check, checksum, natural, pack, unpack } from './records.js';
import { saveProfile, profileAt } from './settings.js';
import { WIDTH, describe, fits, monthOf, pageText, readRows } from './pages.js';

function emptyRoot() {
  return { schema:2, count:0, blocks:[], profiles:[], awards:[], recipes:[], since:null };
}

function rootCopy(raw) {
  if (raw === null) return null;
  let copy;
  try { copy = unpack(raw,'root'); }
  catch (e) {
    if (e.message === 'Unsupported format') throw e;
    return null;
  }
  const r = copy.value;
  check(r && (r.schema === 1 || r.schema === 2), 'Unsupported format');
  if (r.schema === 1) {
    // Pre-release schema 1 stored one timestamped profile. P1 never
    // persisted sessions. No file is changed by a read-only upgrade.
    check(r.settings && r.profiles === undefined, 'Invalid legacy profile');
    r.profiles = [];
    saveProfile({root:r},r.settingsAt,r.settings);
    delete r.settings;
    delete r.settingsAt;
    r.schema = 2;
    copy.migrated = true;
  }
  check(natural(r.count) && Array.isArray(r.blocks) && r.blocks.length === Math.ceil(r.count/WIDTH));
  check(Array.isArray(r.profiles) && Array.isArray(r.awards) && Array.isArray(r.recipes));
  let previous = null;
  for (let i=0;i<r.profiles.length;i++) {
    const p = r.profiles[i];
    check(Array.isArray(p) && p.length === 8 && typeof p[0] === 'number' &&
      natural(Math.abs(p[0])) && (previous === null || previous <= p[0]), 'Invalid profile');
    profileAt({profiles:[p]},p[0]);
    previous = p[0];
  }
  for (let i=0;i<r.blocks.length;i++) {
    const ref = r.blocks[i];
    check(Array.isArray(ref) && ref.length === 2 && natural(Math.abs(ref[0])) &&
      ref[0] !== 0 && Math.abs(ref[0]) <= copy.seq && natural(ref[1]));
  }
  return copy;
}

// A and B mirror the same committed root before success is reported. If
// interrupted between them, the highest intact root owns all child slots.
// Repair the other copy before reusing ANY slot in the next transaction.
function open(io, next) {
  io.read('a',function (a) {
    io.read('b',function (b) {
      const first = rootCopy(a);
      const second = rootCopy(b);
      if (!first && !second) {
        io.read('started',function (flag) {
          check(flag === 'init' || (flag === null && a === null && b === null), 'Missing roots');
          next({seq:0,value:emptyRoot()},null,null);
        });
        return;
      }
      if (first && second && first.seq === second.seq) check(a === b, 'Root conflict');
      const useA = first && (!second || first.seq >= second.seq);
      next(useA ? first : second, a === b ? null : useA ? 'b' : 'a', useA ? a : b);
    });
  });
}

function slot(key, gen) { return key + (gen < 0 ? 'b' : 'a'); }

function alternate(old, seq) {
  if (Math.abs(old) === seq) return old;
  return old > 0 ? -seq : seq;
}

function tree(io, root, seq) {
  let cached = -1;
  let index;

  function fetch(key, gen, hash, next) {
    io.read(slot(key,gen),function (text) {
      check(text !== null && checksum(text) === hash, 'Damaged ' + key);
      const row = unpack(text,key);
      check(row.seq === Math.abs(gen), 'Wrong generation');
      next(row.value);
    });
  }

  // Reconstruct only if the resulting index exactly matches the committed
  // checksum. Orphan writes or unknown slots must never change membership.
  function rebuild(n, ref, next) {
    const entries = [];
    const sequence = Math.abs(ref[0]);
    function step() {
      const id = n*WIDTH + entries.length;
      if (entries.length === WIDTH || id === root.count) {
        check(checksum(pack('i'+n,sequence,entries)) === ref[1], 'Damaged index');
        next(entries);
        return;
      }
      const key = 'd'+id;
      function candidate(text, sign) {
        if (text === null) return null;
        let item;
        try { item = unpack(text,key); } catch (e) { return null; }
        if (item.seq > sequence) return null;
        const values = item.value;
        const rows = readRows(values,values.length ? Math.floor(values[0][3]/100) : 0);
        return describe(rows,sign*item.seq,checksum(text));
      }
      io.read(key+'a',function (a) {
        const first = candidate(a,1);
        io.read(key+'b',function (b) {
          const second = candidate(b,-1);
          check(first || second,'Damaged page');
          entries.push(!second || (first && first[1] > -second[1]) ? first : second);
          step();
        });
      });
    }
    step();
  }

  function block(n, next) {
    if (cached === n) { next(index); return; }
    const ref = root.blocks[n];
    function use(entries) {
      check(Array.isArray(entries) && entries.length === Math.min(WIDTH,root.count-n*WIDTH));
      index = entries;
      cached = n;
      next(index);
    }
    if (!ref) use([]);
    else io.read(slot('i'+n,ref[0]),function (text) {
      if (text === null || checksum(text) !== ref[1]) { rebuild(n,ref,use); return; }
      const row = unpack(text,'i'+n);
      check(row.seq === Math.abs(ref[0]),'Wrong generation');
      use(row.value);
    });
  }

  function info(id, next) {
    check(natural(id) && id < root.count, 'Missing page');
    block(Math.floor(id/WIDTH),function (entries) { next(entries[id%WIDTH]); });
  }

  function read(id, next) {
    info(id,function (entry) {
      fetch('d'+id,entry[1],entry[2],function (values) { next(readRows(values,entry[0])); });
    });
  }

  function write(id, rows, next) {
    check(natural(id) && id <= root.count);
    delete root.roll;
    const n = Math.floor(id/WIDTH);
    const key = 'd'+id;
    const text = pageText(key,seq,rows);
    check(bytes(text) <= 4096, 'Page full');
    block(n,function (entries) {
      const old = entries[id%WIDTH];
      const gen = alternate(old ? old[1] : 0,seq);
      const ref = root.blocks[n];
      const branch = alternate(ref ? ref[0] : 0,seq);
      entries[id%WIDTH] = describe(rows,gen,checksum(text));
      const listing = pack('i'+n,seq,entries);
      io.write(slot(key,gen),text,function () {
        io.write(slot('i'+n,branch),listing,function () {
          root.blocks[n] = [branch,checksum(listing)];
          if (id === root.count) root.count++;
          next(id);
        });
      });
    });
  }

  function append(d, next) {
    const tail = root.count-1;
    function fresh() {
      fits('d'+root.count,seq,[d]);
      write(root.count,[d],next);
    }
    if (tail < 0) { fresh(); return; }
    info(tail,function (entry) {
      if (entry[0] !== monthOf(d)) { fresh(); return; }
      read(tail,function (rows) {
        rows.push(d);
        if (fits('d'+tail,seq,rows)) write(tail,rows,next);
        else fresh();
      });
    });
  }
  return {root,seq,info,read,write,append};
}

// Only explicit confirmed bulk deletion sets purge. Both roots exclude
// these slots before removal. Repeating cleanup after interruption is safe.
function purge(io, root, next) {
  if (root.purge === undefined) { next(); return; }
  check(root.count === 0 && natural(root.purge), 'Invalid purge');
  let i = root.purge;
  function step() {
    if (i < 0) { delete root.purge; next(); return; }
    const id = i--;
    const key = 'd'+id;
    io.remove(key+'a',function () {
      io.remove(key+'b',function () {
        if (id%WIDTH) { step(); return; }
        const block = 'i'+Math.floor(id/WIDTH);
        io.remove(block+'a',function () { io.remove(block+'b',step); });
      });
    });
  }
  step();
}

// Command number is a compare-and-set precondition, not a wall timestamp.
// A stale command can never become new again, even after clear/reset.
export function transaction(queue, number, change, callback) {
  return queue.run(function (io,done) {
    open(io,function (copy, repair, raw) {
      const root = copy.value;
      const reading = number === null;
      const seq = reading ? copy.seq : copy.seq + 1;
      function respond(value) { done({seq, value, recovered:!!repair, migrated:!!copy.migrated}); }
      if (reading) {
        const db = tree(io,root,seq);
        change({root,seq,read:db.read,info:db.info},respond);
        return;
      }
      check(natural(number) && number === seq, 'Repeated or stale command');
      function begin() {
        change(tree(io,root,seq),function (result) {
          if (root.roll && bytes(pack('root',seq,root)) > 3072) delete root.roll;
          const text = pack('root',seq,root);
          rootCopy(text);
          io.write('a',text,function () {
            io.write('b',text,function () { purge(io,root,function () { respond(result); }); });
          });
        });
      }
      function ready() {
        if (copy.seq === 0) io.write('started','1',begin);
        else purge(io,root,begin);
      }
      if (repair) io.write(repair,raw,ready);
      else if (raw !== null) ready();
      else {
        const initial = pack('root',0,root);
        io.write('started','init',function () {
          io.write('a',initial,function () { io.write('b',initial,ready); });
        });
      }
    });
  },callback);
}
