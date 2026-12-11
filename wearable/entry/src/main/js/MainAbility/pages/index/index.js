import vibrator from '@system.vibrator';

var generation = 0;

export default {
  data: {
    title: 'P0 Input',
    entry: '0',
    result: 'Enter / OK',
    status: 'Vibration ready',
    busy: false,
    stopped: false,
    calls: 0,
    lastEnd: 0
  },
  digit(d) {
    var value = this.entry;
    var dot = value.indexOf('.');
    if (dot >= 0 && value.length - dot > 2) return;
    if (dot < 0 && value.length >= 3 && value !== '0') return;
    this.entry = value === '0' ? d : value + d;
    this.result = 'Not confirmed';
  },
  k0() { this.digit('0'); },
  k1() { this.digit('1'); },
  k2() { this.digit('2'); },
  k3() { this.digit('3'); },
  k4() { this.digit('4'); },
  k5() { this.digit('5'); },
  k6() { this.digit('6'); },
  k7() { this.digit('7'); },
  k8() { this.digit('8'); },
  k9() { this.digit('9'); },
  point() {
    if (this.entry.indexOf('.') >= 0) return;
    this.entry += '.';
    this.result = 'Not confirmed';
  },
  back() {
    this.entry = this.entry.slice(0, -1) || '0';
    this.result = 'Not confirmed';
  },
  confirm() {
    if (!/^\d{1,3}(\.\d{1,2})?$/.test(this.entry)) {
      this.result = 'Incomplete number';
      return;
    }
    this.result = 'OK: ' + Number(this.entry);
  },
  short() { this.pulse('short'); },
  long() { this.pulse('long'); },
  pulse(mode) {
    var now = Date.now();
    if (this.busy || this.stopped || this.calls >= 4 ||
        (this.calls > 0 && now - this.lastEnd < 1500)) return;
    var page = this, token = ++generation;
    var outcome = '';
    this.calls++;
    this.busy = true;
    this.status = mode + ' pending';
    function active() { return token === generation && page.busy; }
    function finish(label) {
      if (!active()) return;
      page.status = label;
      page.lastEnd = Date.now();
      page.busy = false;
    }
    try {
      vibrator.vibrate({
        mode: mode,
        success: function () { if (active() && !outcome) outcome = 'OK'; },
        fail: function (message, code) { if (active() && !outcome) outcome = 'FAIL ' + code; },
        complete: function () { finish(mode + ' ' + (outcome || 'UNKNOWN') + ' #' + page.calls); }
      });
    } catch (e) { finish(mode + ' THROW'); page.stopped = true; }
  },
  onHide() { this.cancel(); },
  onDestroy() { this.cancel(); },
  cancel() {
    generation++;
    if (this.busy) {
      this.busy = false;
      this.stopped = true;
      this.status = 'Cancelled / reopen';
    }
  }
};
