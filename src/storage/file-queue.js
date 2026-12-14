import { bytes, check } from './records.js';

// One outstanding request. Delay every dispatch, including one after resume.
export function fileQueue(file, later, clear, prefix='cl2_') {
  let current = null;
  let timer = null;
  let pending = false;
  let waiting = null;

  function schedule() {
    if (pending || !waiting || timer !== null) return;
    const owner = current;
    timer = later(function () {
      if (current !== owner) return;
      timer = null;
      const task = waiting;
      waiting = null;
      if (task) task();
    }, 100);
  }

  function run(work, notify) {
    if (current) return false;
    const token = {};
    current = token;
    function finish(error, result, stage) {
      if (token !== current) return;
      current = null;
      waiting = null;
      notify(error, result, stage);
    }
    function guard(fn) {
      try { fn(); }
      catch (error) { finish(error || Error()); }
    }
    function request(key, text, next, verify) {
      const reading = text === null;
      const removing = text === undefined;
      check(!waiting && token === current, 'Busy');
      if (!reading && !removing) check(bytes(text) <= 4096, 'Page full');
      waiting = function () {
        let called = false;
        pending = true;
        // Only fixed stage/slot identifiers reach the watch. Never return
        // native messages, paths, request text, or exception strings.
        const slot=key==='a'?'A':key==='b'?'B':key.charAt(0)==='i'?'I':key.charAt(0)==='d'?'D':'X';
        const stage=(verify?'V':reading?'R':removing?'D':'W')+slot;
        function complete(error, value, reason) {
          if (called) return;
          called = true;
          pending = false;
          if (token !== current) { schedule(); return; }
          if (error) finish(error,undefined,stage+'-'+reason);
          else if (verify && value!==verify.text) finish(Error('Verify failed'),undefined,stage+'-DIFF');
          else guard(function () { next(value); });
        }
        const uri = 'internal://app/' + prefix + key + '.json';
        function fail(message, code) {
          if (!verify && (reading || removing) && (code === 301 || code === '301')) complete(null, null);
          else {
            const known=[202,300,301,302,'202','300','301','302'];
            const safe=known.indexOf(code)>=0?code:'FAIL';
            complete(Error('File '+safe),null,safe);
          }
        }
        try {
          if (removing) file.delete({uri,fail,success:function () { complete(null); }});
          else if (reading) {
            file.readText({uri, position:0, length:4096, fail, success:function (data) {
              if (!data || typeof data.text !== 'string') complete(Error('Read failed'),null,'DATA');
              else complete(null, data.text);
            }});
          } else file.writeText({uri, text, append:false, fail, success:function () { complete(null); }});
        } catch (error) { complete(Error('File'),null,'THROW'); }
      };
      schedule();
    }
    function read(key, next) { request(key, null, next); }
    function write(key, text, next) {
      request(key, text, function () {
        request(key,null,()=>next(),{text});
      });
    }
    function remove(key,next) { request(key,undefined,next); }
    guard(function () { work({read,write,remove}, function (result) { finish(null,result); }); });
    return true;
  }

  function cancel() {
    current = null;
    waiting = null;
    if (timer !== null) clear(timer);
    timer = null;
    // A native call already dispatched still owns the slot until its callback.
  }
  return {run,cancel};
}
