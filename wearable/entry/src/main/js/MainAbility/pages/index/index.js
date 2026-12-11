export default {
  data: {
    title: 'P0 Canvas',
    status: 'Press Draw',
    events: 'Tap 0',
    detail: 'R orange / M blue',
    attempted: false,
    drawn: false,
    taps: 0
  },
  draw() {
    if (this.attempted) return;
    this.attempted = true;
    var start = Date.now();
    try {
      var ctx = this.$refs.plot.getContext('2d');
      if (!ctx || typeof ctx.beginPath !== 'function' ||
          typeof ctx.moveTo !== 'function' || typeof ctx.lineTo !== 'function' ||
          typeof ctx.stroke !== 'function') {
        this.status = 'Canvas API missing';
        return;
      }
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#b0b0b0';
      ctx.beginPath();
      ctx.moveTo(8, 8);
      ctx.lineTo(8, 152);
      ctx.lineTo(248, 152);
      ctx.stroke();
      // The midpoint is time zero. Historical R has two exact vertical jumps.
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(128, 8);
      ctx.lineTo(128, 152);
      ctx.stroke();
      this.history(ctx, '#ffac50', [[8,152],[38,152],[38,80],[88,105],[88,32],[128,58]]);
      this.history(ctx, '#61c9ff', [[8,152],[38,152],[58,110],[88,119],[108,76],[128,67]]);
      // Explicit dashes; do not rely on Full ArkUI setLineDash.
      this.forecast(ctx, '#ffac50', 58, 112);
      this.forecast(ctx, '#61c9ff', 67, 117);
      this.drawn = true;
      this.status = 'Draw JS ' + (Date.now() - start) + 'ms';
    } catch (e) {
      this.status = 'Canvas draw failed';
    }
  },
  history(ctx, color, points) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (var i = 1; i < points.length; i++) {
      ctx.lineTo(points[i][0], points[i][1]);
    }
    ctx.stroke();
  },
  forecast(ctx, color, from, to) {
    ctx.strokeStyle = color;
    ctx.beginPath();
    for (var x = 128; x < 248; x += 12) {
      ctx.moveTo(x, Math.round(from + (to - from) * (x - 128) / 120));
      ctx.lineTo(x + 8, Math.round(from + (to - from) * (x + 8 - 128) / 120));
    }
    ctx.stroke();
  },
  tap(event) {
    this.taps++;
    this.events = 'Tap ' + this.taps + ' / ' + (event == null ? 'no arg' : typeof event);
  },
  left() {
    if (this.drawn) this.detail = '-6h R0 M0';
  },
  now() {
    if (this.drawn) this.detail = '0h R94 M85';
  },
  right() {
    if (this.drawn) this.detail = '+6h R40 M35';
  }
};
