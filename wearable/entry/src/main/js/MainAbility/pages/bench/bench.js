import router from '@system.router';

var samples = [];
export default {
  data: {
    title: 'P0 Bench',
    sentAt: 0,
    routeText: 'Route stamp --',
    status: 'Run 20 manual samples',
    stats: 'Median -- / p95 --',
    result: 'Math checksum --',
    n: 0,
    lastEnd: 0,
    busy: false,
    leaving: false,
    stopped: false
  },
  onInit() {
    samples = [];
    this.n = 0;
    this.lastEnd = 0;
    this.busy = false;
    this.leaving = false;
    this.stopped = false;
    this.status = 'Run 20 manual samples';
    this.stats = 'Median -- / p95 --';
    this.result = 'Math checksum --';
  },
  onShow() {
    if (typeof this.sentAt === 'number' && this.sentAt > 0) {
      var elapsed = Date.now() - this.sentAt;
      this.routeText = elapsed >= 0 && elapsed < 60000 ? 'Replace-to-show ' + elapsed + 'ms' : 'Route stamp invalid';
    } else { this.routeText = 'Route stamp missing'; }
  },
  run() {
    if (this.busy || this.leaving || this.stopped || this.n >= 20) return;
    var start = Date.now();
    if (this.n && start - this.lastEnd < 250) return;
    this.busy = true;
    try {
      // Fixed synthetic numeric workload, not product kinetics.
      var sum = 0;
      for (var i = 0; i < 128; i++) {
        sum += Math.exp(-i / 64) + Math.exp(-i / 128);
      }
      var log = Math.log(2);
      var elapsed = Date.now() - start;
      if (!isFinite(sum) || Math.abs(sum - 136.5) > 20 || Math.abs(log - 0.6931471805599453) > 0.000001 ||
          !isFinite(elapsed) || elapsed < 0) throw Error('math or clock');
      samples.push(elapsed);
      this.n = samples.length;
      this.status = 'Run ' + this.n + '/20: ' + elapsed + 'ms';
      this.result = 'Sum ' + Math.round(sum * 1000) / 1000 + ' log2 OK';
      if (this.n === 20) {
        samples.sort(function (a,b) { return a-b; });
        var median = (samples[9] + samples[10]) / 2;
        this.stats = 'Med ' + median + ' / p95 ' + samples[18] + 'ms';
        this.status = '20/20 min ' + samples[0] + ' max ' + samples[19] + 'ms';
      }
    } catch (e) {
      this.stopped = true;
      this.status = 'Math / clock FAIL';
    } finally { this.lastEnd = Date.now(); this.busy = false; }
  },
  back() {
    if (this.busy || this.leaving) return;
    this.leaving = true;
    try { router.replace({uri:'pages/index/index'}); }
    catch (e) { this.leaving = false; this.status = 'Back: ' + String(e).slice(0, 40); }
  },
  swipe(e) { if (e && e.direction === 'right') this.back(); }
};
