import file from '@system.file';

var uri = 'internal://app/p0_combined_graph.json';
var fixtureA = '{"version":1,"scale":60}';
var fixtureB = '{"version":2,"scale":100}';
var generation = 0;
var timerId = null;

export default {
  data: {
    title: 'P0 Combined',
    status: 'No startup I/O',
    events: 'Save A or Load',
    coords: 'No verified file',
    detail: 'Cursor at Now',
    count: 128,
    showRange: true,
    ioBusy: false,
    stopped: false,
    scale: 0,
    cursor: 128,
    frames: 0,
    taps: 0,
    drawn: false,
    failed: false,
    busy: false,
    lastDrawEnd: 0,
    lastTap: 0
  },
  onHide() { this.cancel(); },
  onDestroy() { this.cancel(); },
  cancel() {
    generation++;
    if (timerId !== null) clearTimeout(timerId);
    timerId = null;
    if (this.ioBusy) {
      this.ioBusy = false;
      this.stopped = true;
      this.events = 'Cancelled / reopen';
    }
  },
  saveA() { this.transfer(fixtureA); },
  saveB() { this.transfer(fixtureB); },
  load() { this.transfer(null); },
  transfer(expected) {
    if (this.ioBusy || this.busy || this.failed || this.stopped || this.frames >= 20) return;
    if (this.frames && Date.now() - this.lastDrawEnd < 250) return;
    var page = this;
    var token = ++generation;
    var start = Date.now();
    this.ioBusy = true;
    this.events = expected ? 'Write pending' : 'Read pending';
    this.coords = 'Waiting for file';
    function active() { return token === generation && page.ioBusy; }
    function stop(label) {
      if (!active()) return;
      page.ioBusy = false;
      page.stopped = true;
      page.events = label;
      page.coords = 'STOP / reopen';
    }
    function later(fn, delay) {
      if (!active()) return;
      try {
        timerId = setTimeout(function () {
          if (!active()) return;
          timerId = null;
          fn();
        }, delay);
      } catch (e) { stop('Timer THROW'); }
    }
    function readBack() {
      if (!active()) return;
      var completed = false;
      page.events = 'Read pending';
      try {
        file.readText({
          uri: uri, position: 0, length: 128,
          success: function (data) {
            if (completed || !active()) return;
            completed = true;
            var text = data && data.text;
            if ((text !== fixtureA && text !== fixtureB) || (expected && text !== expected)) {
              stop('Read MISMATCH');
              return;
            }
            var scale = text === fixtureA ? 60 : 100;
            var label = text === fixtureA ? 'A' : 'B';
            page.events = 'Verified ' + label + ' ' + (Date.now() - start) + 'ms';
            page.coords = 'Draw scheduled';
            later(function () {
              page.ioBusy = false;
              page.scale = scale;
              page.drawFrame(128, page.cursor, true);
              page.coords = page.failed ? 'Draw failed' : 'File ' + label + ' / ' + scale + '%';
            }, 250);
          },
          fail: function (message, code) {
            if (completed || !active()) return;
            completed = true;
            stop('Read FAIL ' + code);
          }
        });
      } catch (e) { if (!completed) stop('Read THROW'); }
    }
    if (!expected) { readBack(); return; }
    var completed = false;
    try {
      file.writeText({
        uri: uri, text: expected, append: false,
        success: function () {
          if (completed || !active()) return;
          completed = true;
          page.events = 'Write OK / wait';
          later(readBack, 100);
        },
        fail: function (message, code) {
          if (completed || !active()) return;
          completed = true;
          stop('Write FAIL ' + code);
        }
      });
    } catch (e) { if (!completed) stop('Write THROW'); }
  },
  drawFrame(count, cursor, showRange) {
    if (this.failed || this.busy || this.ioBusy || this.stopped || !this.scale || this.frames >= 20) return;
    var start = Date.now();
    // Drop early requests, never queue them. Conservative 4 Hz ceiling.
    if (this.frames > 0 && start - this.lastDrawEnd < 250) return;
    this.busy = true;
    var r = [[8,152],[38,152],[38,80],[88,105],[88,32],[128,58]];
    var m = [[8,152],[38,152],[58,110],[88,119],[108,76],[128,67]];
    var scale = this.scale / 100;
    for (var i = 0; i < r.length; i++) {
      r[i][1] = 152 - Math.round((152 - r[i][1]) * scale);
      m[i][1] = 152 - Math.round((152 - m[i][1]) * scale);
    }
    var rEnd = 152 - Math.round(40 * scale);
    var mEnd = 152 - Math.round(35 * scale);
    try {
      var ctx = this.$refs.plot.getContext('2d');
      if (!ctx || typeof ctx.fillRect !== 'function' ||
          typeof ctx.beginPath !== 'function' || typeof ctx.moveTo !== 'function' ||
          typeof ctx.lineTo !== 'function' || typeof ctx.stroke !== 'function') {
        this.failed = true;
        this.status = 'Canvas API missing';
        return;
      }
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, 256, 160);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#b0b0b0';
      ctx.beginPath();
      ctx.moveTo(8, 8);
      ctx.lineTo(8, 152);
      ctx.lineTo(248, 152);
      ctx.stroke();
      this.marker(ctx, 128, '#ffffff');
      if (showRange) {
        this.bound(ctx, '#eddf85', r, 1.2, count / 2, rEnd);
        this.bound(ctx, '#9abf85', r, 0.8, count / 2, rEnd);
      }
      this.history(ctx, '#ffac50', r, count / 2);
      this.history(ctx, '#61c9ff', m, count / 2);
      this.forecast(ctx, '#ffac50', r[5][1], rEnd, count / 2);
      this.forecast(ctx, '#61c9ff', m[5][1], mEnd, count / 2);
      if (cursor !== 128) this.marker(ctx, cursor, '#65ef9c');
      var elapsed = Date.now() - start;
      var rv = 152 - this.valueAt(r, rEnd, cursor);
      var mv = 152 - this.valueAt(m, mEnd, cursor);
      this.count = count;
      this.showRange = showRange;
      this.cursor = cursor;
      this.frames++;
      this.drawn = true;
      this.status = count + (showRange ? 'x4 #' : 'x2 #') + this.frames + ' JS ' + elapsed + 'ms';
      this.detail = ((cursor - 128) * 3) + 'min R' + rv + ' M' + mv;
    } catch (e) {
      this.failed = true;
      this.status = 'Canvas draw failed';
    } finally {
      this.lastDrawEnd = Date.now();
      this.busy = false;
    }
  },
  bound(ctx, color, points, scale, count, end) {
    var bound = [];
    for (var i = 0; i < points.length; i++) {
      bound.push([points[i][0], 152 - Math.round((152 - points[i][1]) * scale)]);
    }
    this.history(ctx, color, bound, count);
    this.forecast(ctx, color, bound[5][1], 152 - Math.round((152 - end) * scale), count);
  },
  marker(ctx, x, color) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, 8);
    ctx.lineTo(x, 152);
    ctx.stroke();
  },
  history(ctx, color, points, count) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    // Allocate count-1 vertices across the five segments, retaining exact jumps.
    for (var i = 1; i < points.length; i++) {
      var n = Math.floor(i * (count - 1) / 5) - Math.floor((i - 1) * (count - 1) / 5);
      var a = points[i - 1], b = points[i];
      for (var j = 1; j <= n; j++) {
        ctx.lineTo(Math.round(a[0] + (b[0] - a[0]) * j / n),
          Math.round(a[1] + (b[1] - a[1]) * j / n));
      }
    }
    ctx.stroke();
  },
  forecast(ctx, color, from, to, count) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var n = Math.floor((i + 1) * count / 10) - Math.floor(i * count / 10);
      var x = 128 + i * 12;
      ctx.moveTo(x, Math.round(from + (to - from) * (x - 128) / 120));
      for (var j = 1; j < n; j++) {
        var at = Math.round(x + 8 * j / (n - 1));
        ctx.lineTo(at, Math.round(from + (to - from) * (at - 128) / 120));
      }
    }
    ctx.stroke();
  },
  valueAt(points, end, x) {
    if (x >= 128) return Math.round(points[5][1] + (end - points[5][1]) * (x - 128) / 120);
    // Right-continuous at vertical dose jumps.
    for (var i = 1; i < points.length; i++) {
      var a = points[i - 1], b = points[i];
      if (x < b[0]) return Math.round(a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]));
    }
    return points[5][1];
  },
  select(x) {
    if (!this.drawn) return;
    this.drawFrame(this.count, Math.max(8, Math.min(248, Math.round(x))), this.showRange);
  },
  prev() { this.select(this.cursor - 20); },
  now() { this.select(128); },
  next() { this.select(this.cursor + 20); },
  numeric(event, name) {
    if (!event) return '-';
    try {
      var v = event[name];
      return typeof v === 'number' && isFinite(v) ? Math.round(v) : '-';
    } catch (e) { return '-'; }
  },
  tap(event) {
    var now = Date.now();
    if (this.ioBusy || this.stopped || this.failed || this.taps >= 20 || (this.taps > 0 && now - this.lastTap < 250)) return;
    this.lastTap = now;
    this.taps++;
    var gx = this.numeric(event, 'globalX'), gy = this.numeric(event, 'globalY');
    this.events = 'Tap ' + this.taps + ' G' + gx + ',' + gy;
    // Diagnostic layout: 466px root, centered 256px plot, nominal origin 105px.
    // The device test must confirm the coordinate system and scale.
    if (typeof gx !== 'number' || gx < 105 || gx > 361) {
      this.coords = 'Outside / no globalX';
      return;
    }
    var local = gx - 105;
    var target = Math.max(8, Math.min(248, local));
    this.coords = 'Local ' + local + ' / target ' + target;
    if (this.drawn && target !== this.cursor) this.select(target);
  }
};
