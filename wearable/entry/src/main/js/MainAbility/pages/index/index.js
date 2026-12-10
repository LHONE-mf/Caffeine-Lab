import file from '@system.file';

var uri = 'internal://app/p0_utf8.json';
var movedUri = 'internal://app/p0_utf8_moved.json';
var oldCopy = 'internal://app/p0_utf8_copy.json';
var timerId = null;
var generation = 0;
var entries = [];
var entryIndex = 0;

export default {
  data: {
    title: 'P0 Queue',
    status: 'Ready - read only',
    detail: 'List first',
    timeText: '-- ms',
    phase: 'list',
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
  next() {
    if (this.busy || this.phase !== 'timer' || !entries.length) return;
    var item = entries[entryIndex];
    this.title = 'File ' + (entryIndex + 1) + '/' + entries.length;
    this.status = item.name.slice(0, 23);
    this.detail = item.name.slice(23, 58) + (item.name.length > 58 ? '...' : '');
    this.timeText = item.meta;
    entryIndex = (entryIndex + 1) % entries.length;
  },
  list() {
    if (this.busy || this.phase !== 'list') return;
    this.busy = true;
    this.status = 'List pending';
    var page = this;
    var token = ++generation;
    var start = Date.now();
    function finish(status, passed, detail) {
      if (token !== generation || !page.busy) return;
      page.status = status;
      page.detail = detail;
      page.timeText = (Date.now() - start) + ' ms';
      page.phase = passed ? 'timer' : 'stopped';
      page.busy = false;
    }
    try {
      file.list({
        uri: 'internal://app/',
        success: function (data) {
          var files = data && data.fileList;
          if (!files || typeof files.length !== 'number') {
            finish('List MISMATCH', false, 'No fileList');
            return;
          }
          if (files.length > 8) {
            finish('List too large', false, 'Count ' + files.length);
            return;
          }
          entries = [];
          entryIndex = 0;
          var original = false;
          var moved = false;
          var copy = false;
          for (var i = 0; i < files.length; i++) {
            var item = files[i] || {};
            entries.push({
              name: String(item.uri),
              meta: String(item.length).slice(0, 12) + ' B / ' + String(item.type).slice(0, 10)
            });
            if (item.uri === uri || item.uri === 'p0_utf8.json') original = item.length === 4103 && item.type === 'file';
            if (item.uri === movedUri || item.uri === 'p0_utf8_moved.json') moved = item.length === 4103 && item.type === 'file';
            if (item.uri === oldCopy || item.uri === 'p0_utf8_copy.json') copy = true;
          }
          var passed = original && moved && !copy;
          finish(passed ? 'List OK' : 'List MISMATCH', true, 'Count ' + files.length);
        },
        fail: function (message, code) { finish('List FAIL ' + code, false, 'STOP - report'); }
      });
    } catch (error) { finish('List THROW', false, 'STOP - report'); }
  },
  timer() {
    if (this.busy || this.phase !== 'timer') return;
    this.busy = true;
    this.title = 'P0 Queue';
    this.status = 'Timer pending';
    this.detail = 'One-shot 100 ms';
    this.timeText = '-- ms';
    var page = this;
    var token = ++generation;
    var start = Date.now();
    try {
      timerId = setTimeout(function () {
        if (token !== generation) return;
        timerId = null;
        page.status = 'Timer OK';
        page.detail = 'Auto 2 next';
        page.timeText = (Date.now() - start) + ' ms';
        page.phase = 'auto';
        page.busy = false;
      }, 100);
    } catch (error) {
      this.status = 'Timer THROW';
      this.phase = 'stopped';
      this.busy = false;
    }
  },
  auto() {
    if (this.busy || this.phase !== 'auto') return;
    this.busy = true;
    this.status = 'Read 1 pending';
    this.detail = 'Two small reads';
    var page = this;
    var token = ++generation;
    var start = Date.now();
    function finish(status, passed) {
      if (token !== generation || !page.busy) return;
      page.status = status;
      page.detail = passed ? '2/2 exact' : 'STOP - report';
      page.timeText = (Date.now() - start) + ' ms';
      page.phase = passed ? 'done' : 'stopped';
      page.busy = false;
    }
    function read(index) {
      if (token !== generation || !page.busy) return;
      var completed = false;
      var first = index === 1;
      try {
        file.readText({
          uri: uri,
          position: first ? 0 : 4095,
          length: first ? 6 : 8,
          success: function (data) {
            if (completed || token !== generation || !page.busy) return;
            completed = true;
            if (!data || data.text !== (first ? '{"s":"' : 'я茶Z"}')) {
              finish('Read ' + index + ' MISMATCH', false);
              return;
            }
            if (!first) {
              finish('Auto 2 OK', true);
              return;
            }
            page.status = 'Read 1 OK';
            page.detail = 'Waiting 100 ms';
            try {
              timerId = setTimeout(function () {
                if (token !== generation) return;
                timerId = null;
                page.status = 'Read 2 pending';
                read(2);
              }, 100);
            } catch (error) { finish('Timer THROW', false); }
          },
          fail: function (message, code) {
            if (completed) return;
            completed = true;
            finish('Read ' + index + ' FAIL ' + code, false);
          }
        });
      } catch (error) {
        if (!completed) finish('Read ' + index + ' THROW', false);
      }
    }
    read(1);
  }
};
