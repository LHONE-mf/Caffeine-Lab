import file from '@system.file';

var a = 'internal://app/p0_recovery_a.json';
var b = 'internal://app/p0_recovery_b.json';
var oldText = '{"version":1,"dose":80,"name":"чай"}';
var newText = '{"version":2,"dose":120,"name":"咖啡"}';
var partial = '{"version":2,"dose":120';
var timerId = null;
var generation = 0;

export default {
  data: {
    title: 'P0 Recovery',
    status: 'Ready - no writes',
    detail: 'Old A or Recover',
    timeText: '-- ms',
    phase: 'ready',
    busy: false
  },
  onHide() { this.cancel(); },
  onDestroy() { this.cancel(); },
  cancel() {
    generation++;
    if (timerId !== null) clearTimeout(timerId);
    timerId = null;
    if (this.busy) {
      this.busy = false;
      this.phase = 'stopped';
      this.status = 'Cancelled';
      this.detail = 'Reopen to recover';
    }
  },
  old() {
    if (!this.busy && this.phase === 'ready') this.write(a, oldText, 'Old A', 'oldWritten', 'Partial B next');
  },
  partial() {
    if (!this.busy && this.phase === 'oldWritten') this.write(b, partial, 'Partial B', 'partialWritten', 'Reopen - Recover');
  },
  commit() {
    if (!this.busy && this.phase === 'oldRecovered') this.write(b, newText, 'New B', 'newWritten', 'Reopen - Recover');
  },
  write(uri, text, label, phase, detail) {
    var page = this;
    var token = ++generation;
    var start = Date.now();
    this.busy = true;
    this.status = label + ' pending';
    this.timeText = '-- ms';
    function finish(status, passed) {
      if (token !== generation || !page.busy) return;
      page.status = status;
      page.detail = passed ? detail : 'STOP - report';
      page.phase = passed ? phase : 'stopped';
      page.timeText = (Date.now() - start) + ' ms';
      page.busy = false;
    }
    try {
      file.writeText({
        uri: uri,
        text: text,
        append: false,
        success: function () { finish(label + ' OK', true); },
        fail: function (message, code) { finish(label + ' FAIL ' + code, false); }
      });
    } catch (error) { finish(label + ' THROW', false); }
  },
  recover() {
    if (this.busy || this.phase === 'stopped') return;
    var page = this;
    var token = ++generation;
    var start = Date.now();
    this.busy = true;
    this.status = 'Read A pending';
    this.detail = 'Two-slot check';
    this.timeText = '-- ms';
    function finish(status, phase, detail) {
      if (token !== generation || !page.busy) return;
      page.status = status;
      page.detail = detail;
      page.phase = phase;
      page.timeText = (Date.now() - start) + ' ms';
      page.busy = false;
    }
    function read(isA) {
      if (token !== generation || !page.busy) return;
      var completed = false;
      var label = isA ? 'A' : 'B';
      try {
        file.readText({
          uri: isA ? a : b,
          position: 0,
          length: 128,
          success: function (data) {
            if (completed || token !== generation || !page.busy) return;
            completed = true;
            var text = data && data.text;
            if (isA) {
              if (text !== oldText) {
                finish('A MISMATCH', 'stopped', 'STOP - report');
                return;
              }
              page.status = 'A EXACT';
              page.detail = 'Waiting 100 ms';
              try {
                timerId = setTimeout(function () {
                  if (token !== generation) return;
                  timerId = null;
                  page.status = 'Read B pending';
                  read(false);
                }, 100);
              } catch (error) { finish('Timer THROW', 'stopped', 'STOP - report'); }
            } else if (text === partial) {
              finish('Recover A1', 'oldRecovered', 'A exact / B partial');
            } else if (text === newText) {
              finish('Recover B2', 'done', 'A exact / B exact');
            } else {
              finish('B MISMATCH', 'stopped', 'STOP - report');
            }
          },
          fail: function (message, code) {
            if (completed) return;
            completed = true;
            finish(label + ' FAIL ' + code, 'stopped', 'STOP - report');
          }
        });
      } catch (error) {
        if (!completed) finish(label + ' THROW', 'stopped', 'STOP - report');
      }
    }
    read(true);
  }
};
