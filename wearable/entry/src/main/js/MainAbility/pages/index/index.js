import file from '@system.file';

var original = 'internal://app/p0_utf8.json';
var moved = 'internal://app/p0_utf8_moved.json';
var copy = 'internal://app/p0_utf8_copy.json';
var tail = 'я茶Z"}';
var timerId = null;
var generation = 0;

function firstPart() {
  var ascii = '0123456789ABCDEF';
  while (ascii.length < 4096) ascii += ascii;
  return '{"s":"' + ascii.slice(0, 4089);
}

export default {
  data: {
    title: 'P0 Queue 4',
    status: 'Ready - read only',
    detail: 'Check copy',
    timeText: '-- ms',
    phase: 'get',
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
      this.detail = 'Reopen to retry';
    }
  },
  check() {
    if (this.busy) return;
    var phase = this.phase;
    if (phase !== 'get' && phase !== 'first' && phase !== 'tail') return;
    var page = this;
    var token = ++generation;
    var start = Date.now();
    this.busy = true;
    this.status = 'Copy ' + phase + ' pending';
    this.timeText = '-- ms';
    function finish(status, next, detail) {
      if (token !== generation || !page.busy) return;
      page.status = status;
      page.phase = next;
      page.detail = detail;
      page.timeText = (Date.now() - start) + ' ms';
      page.busy = false;
    }
    try {
      if (phase === 'get') {
        file.get({
          uri: copy,
          recursive: false,
          success: function (data) {
            if (data && data.type === 'file' && data.length === 4103) finish('Copy EXISTS', 'first', '4103 B - Check again');
            else finish('Copy META MISMATCH', 'stopped', 'STOP - report');
          },
          fail: function (message, code) {
            if (code === 301) finish('Copy ABSENT 301', 'auto', 'Auto 4 next');
            else finish('Get FAIL ' + code, 'stopped', 'STOP - report');
          }
        });
      } else {
        file.readText({
          uri: copy,
          position: phase === 'first' ? 0 : 4095,
          length: phase === 'first' ? 4095 : 8,
          success: function (data) {
            if (token !== generation || !page.busy) return;
            if (!data || data.text !== (phase === 'first' ? firstPart() : tail)) {
              finish('Copy MISMATCH', 'stopped', 'STOP - report');
            } else if (phase === 'first') finish('Copy FIRST EXACT', 'tail', 'Check again');
            else finish('Copy BOTH EXACT', 'auto', 'Auto 4 next');
          },
          fail: function (message, code) { finish('Copy FAIL ' + code, 'stopped', 'STOP - report'); }
        });
      }
    } catch (error) { finish('Check THROW', 'stopped', 'STOP - report'); }
  },
  auto() {
    if (this.busy || this.phase !== 'auto') return;
    var page = this;
    var token = ++generation;
    var start = Date.now();
    this.busy = true;
    this.timeText = '-- ms';
    function finish(status, passed) {
      if (token !== generation || !page.busy) return;
      page.status = status;
      page.detail = passed ? '4/4 exact - 8206 B' : 'STOP - report';
      page.timeText = (Date.now() - start) + ' ms';
      page.phase = passed ? 'done' : 'stopped';
      page.busy = false;
    }
    function read(index) {
      if (token !== generation || !page.busy) return;
      var completed = false;
      var first = index % 2 === 0;
      page.status = 'Read ' + (index + 1) + '/4 pending';
      page.detail = index < 2 ? 'Original' : 'Moved';
      try {
        file.readText({
          uri: index < 2 ? original : moved,
          position: first ? 0 : 4095,
          length: first ? 4095 : 8,
          success: function (data) {
            if (completed || token !== generation || !page.busy) return;
            completed = true;
            if (!data || data.text !== (first ? firstPart() : tail)) {
              finish('Read ' + (index + 1) + ' MISMATCH', false);
              return;
            }
            if (index === 3) {
              finish('Auto 4 OK', true);
              return;
            }
            page.status = 'Read ' + (index + 1) + '/4 OK';
            page.detail = 'Waiting 100 ms';
            try {
              timerId = setTimeout(function () {
                if (token !== generation) return;
                timerId = null;
                read(index + 1);
              }, 100);
            } catch (error) { finish('Timer THROW', false); }
          },
          fail: function (message, code) {
            if (completed) return;
            completed = true;
            finish('Read ' + (index + 1) + ' FAIL ' + code, false);
          }
        });
      } catch (error) {
        if (!completed) finish('Read ' + (index + 1) + ' THROW', false);
      }
    }
    read(0);
  }
};
