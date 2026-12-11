export default {
  data: {
    title: 'P0 Canvas 2',
    status: 'Press 64 first',
    events: 'Tap 0',
    coords: 'Coordinates unknown',
    detail: 'Cursor at Now',
    count: 64,
    cursor: 128,
    frames: 0,
    taps: 0,
    drawn: false,
    failed: false
  },
  load64() {
    this.count = 64;
    this.draw();
  },
  load128() {
    if (!this.drawn) return;
    this.count = 128;
    this.draw();
  },
  draw() {
    if (this.failed || this.frames >= 40) return;
    var start = Date.now();
    var count = this.count;
    var cursor = this.cursor;
    var r = [[8,152],[38,152],[38,80],[88,105],[88,32],[128,58]];
    var m = [[8,152],[38,152],[58,110],[88,119],[108,76],[128,67]];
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
      this.history(ctx, '#ffac50', r, count / 2);
      this.history(ctx, '#61c9ff', m, count / 2);
      this.forecast(ctx, '#ffac50', 58, 112, count / 2);
      this.forecast(ctx, '#61c9ff', 67, 117, count / 2);
      if (cursor !== 128) this.marker(ctx, cursor, '#65ef9c');
      var elapsed = Date.now() - start;
      var rv = 152 - this.valueAt(r, 112, cursor);
      var mv = 152 - this.valueAt(m, 117, cursor);
      this.frames++;
      this.drawn = true;
      this.status = count + 'x2 #' + this.frames + ' JS ' + elapsed + 'ms';
      this.detail = ((cursor - 128) * 3) + 'min R' + rv + ' M' + mv;
    } catch (e) {
      this.failed = true;
      this.status = 'Canvas draw failed';
    }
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
    if (!this.drawn || this.failed || this.frames >= 40) return;
    this.cursor = Math.max(8, Math.min(248, Math.round(x)));
    this.draw();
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
    this.taps++;
    var x = this.numeric(event, 'x'), y = this.numeric(event, 'y');
    var lx = this.numeric(event, 'localX'), ly = this.numeric(event, 'localY');
    var keys = '';
    try { if (event) keys = Object.keys(event).slice(0, 6).join(','); } catch (e) {}
    this.events = 'Tap ' + this.taps + ' x' + x + ' y' + y + ' L' + lx + ',' + ly;
    this.coords = keys ? keys.slice(0, 38) : 'No enumerable keys';
    // Raw x/y may be screen coordinates. Do not silently interpret them as local.
    if (typeof lx === 'number' && lx >= 0 && lx <= 256) this.select(lx);
  }
};
