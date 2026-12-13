import device from '@system.device';
import router from '@system.router';

var generation = 0;
export default {
  data: {
    title: 'P0 System',
    localText: 'Local --',
    utcText: 'UTC --',
    zoneText: 'Offset --',
    localeText: 'Locale --',
    screenText: 'Window --',
    apiText: 'API --',
    status: 'Clock / Info / Bench',
    ready: false,
    busy: false,
    navigating: false
  },
  onShow() { this.ready = true; this.navigating = false; },
  onHide() { this.cancel(); },
  onDestroy() { this.cancel(); },
  cancel() {
    generation++;
    this.ready = false;
    if (this.busy) {
      this.busy = false;
      this.status = 'Info cancelled';
    }
  },
  pad(n) { return n < 10 ? '0' + n : '' + n; },
  format(y,m,d,h,mi,s) {
    return y + '-' + this.pad(m) + '-' + this.pad(d) + ' ' + this.pad(h) + ':' + this.pad(mi) + ':' + this.pad(s);
  },
  clock() {
    if (this.busy || this.navigating) return;
    this.localText = 'Local unavailable';
    this.utcText = 'UTC unavailable';
    this.zoneText = 'Offset unavailable';
    try {
      var d = new Date(Date.now());
      if (!isFinite(d.getTime())) throw Error('invalid date');
      this.localText = 'L ' + this.format(d.getFullYear(), d.getMonth()+1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds());
      try {
        this.utcText = 'U ' + this.format(d.getUTCFullYear(), d.getUTCMonth()+1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds());
      } catch (e) {}
      try {
        var offset = -d.getTimezoneOffset();
        if (typeof offset === 'number' && isFinite(offset)) this.zoneText = 'UTC offset ' + (offset >= 0 ? '+' : '') + offset + ' min';
      } catch (e) {}
      this.status = 'Clock sampled';
    } catch (e) { this.status = 'Clock FAIL'; }
  },
  field(value) {
    return typeof value === 'string' || (typeof value === 'number' && isFinite(value)) ? String(value).slice(0, 20) : '?';
  },
  info() {
    if (!this.ready || this.busy || this.navigating) return;
    var page = this, token = ++generation, start = Date.now();
    this.busy = true;
    this.status = 'Info pending';
    this.localeText = 'Locale --';
    this.screenText = 'Window --';
    this.apiText = 'API --';
    function active() { return token === generation && page.busy; }
    function finish(label) {
      if (!active()) return;
      page.status = label;
      page.busy = false;
    }
    try {
      device.getInfo({
        success: function (data) {
          if (!active()) return;
          if (!data) { finish('Info empty'); return; }
          page.localeText = 'Locale ' + page.field(data.language) + '/' + page.field(data.region);
          page.screenText = page.field(data.windowWidth) + 'x' + page.field(data.windowHeight) + ' ' + page.field(data.screenShape);
          page.apiText = 'API ' + page.field(data.apiVersion) + ' density ' + page.field(data.screenDensity);
          finish('Info JS ' + (Date.now() - start) + 'ms');
        },
        fail: function (message, code) { finish('Info FAIL ' + code); }
      });
    } catch (e) { finish('Info THROW'); }
  },
  bench() {
    if (!this.ready || this.busy || this.navigating) return;
    this.navigating = true;
    this.status = 'Opening Bench';
    try {
      router.replace({uri:'pages/bench/bench',params:{sentAt:Date.now()}});
    } catch (e) {
      this.navigating = false;
      this.status = 'Route: ' + String(e).slice(0, 40);
    }
  },
  swipe(e) { if (e && e.direction === 'left') this.bench(); }
};
