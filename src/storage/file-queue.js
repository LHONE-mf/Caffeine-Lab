import { bytes, check } from './records.js';

// One outstanding request. Delay every dispatch, including one after resume.
export function fileQueue(file, later, clear) {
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
    function finish(error, result) {
      if (token !== current) return;
      current = null;
      waiting = null;
      notify(error, result);
    }
    function guard(fn) {
      try { fn(); }
      catch (error) { finish(error); }
    }
    function request(key, text, next) {
      const reading = text === null;
      const removing = text === undefined;
      check(!waiting && token === current, 'Busy');
      if (!reading && !removing) check(bytes(text) <= 4096, 'Page full');
      waiting = function () {
        let called = false;
        pending = true;
        function complete(error, value) {
          if (called) return;
          called = true;
          pending = false;
          if (token !== current) { schedule(); return; }
          if (error) finish(error);
          else guard(function () { next(value); });
        }
        const uri = 'internal://app/cl2_' + key + '.json';
        function fail(message, code) {
          if ((reading || removing) && (code === 301 || code === '301')) complete(null, null);
          else complete(Error('File ' + code));
        }
        try {
          if (removing) file.delete({uri,fail,success:function () { complete(null); }});
          else if (reading) {
            file.readText({uri, position:0, length:4096, fail, success:function (data) {
              if (!data || typeof data.text !== 'string') complete(Error('Read failed'));
              else complete(null, data.text);
            }});
          } else file.writeText({uri, text, append:false, fail, success:function () { complete(null); }});
        } catch (error) { complete(error); }
      };
      schedule();
    }
    function read(key, next) { request(key, null, next); }
    function write(key, text, next) {
      request(key, text, function () {
        read(key, function (stored) {
          check(stored === text, 'Verify failed');
          next();
        });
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
