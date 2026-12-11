export default {
  data: {
    title: 'P0 Chart 3',
    status: '17 x2 baseline',
    events: 'Tap 0 / Update 0',
    detail: 'i0 R0 M0',
    points: 17,
    selected: 0,
    taps: 0,
    updates: 0,
    showRange: false,
    ops17: {
      xAxis: {min: 0, max: 16, axisTick: 4, display: true, color: '#b0b0b0'},
      yAxis: {min: 0, max: 160, axisTick: 4, display: true, color: '#b0b0b0'},
      series: {lineStyle: {width: '2px', smooth: false}}
    },
    ops64: {
      xAxis: {min: 0, max: 64, axisTick: 4, display: true, color: '#b0b0b0'},
      yAxis: {min: 0, max: 160, axisTick: 4, display: true, color: '#b0b0b0'},
      series: {lineStyle: {width: '2px', smooth: false}}
    },
    ops128: {
      xAxis: {min: 0, max: 128, axisTick: 4, display: true, color: '#b0b0b0'},
      yAxis: {min: 0, max: 160, axisTick: 4, display: true, color: '#b0b0b0'},
      series: {lineStyle: {width: '2px', smooth: false}}
    },
    data17: [
      {strokeColor: '#ffac50', gradient: false, data: [0,0,80,74,68,62,56,51,131,119,108,98,89,80,72,65,58]},
      {strokeColor: '#61c9ff', gradient: false, data: [0,0,0,38,53,55,53,49,45,79,99,94,86,78,70,63,56]}
    ],
    data64: [],
    data128: []
  },
  tap() {
    this.taps++;
    this.showEvents();
  },
  showEvents() {
    this.events = 'Tap ' + this.taps + ' / Update ' + this.updates;
  },
  load64() {
    this.load(64);
  },
  load128() {
    if (this.points === 17) {
      this.status = '64 first';
      return;
    }
    this.load(128);
  },
  range() {
    this.showRange = !this.showRange;
    this.load(this.points);
  },
  update() {
    this.updates++;
    this.load(this.points);
    this.showEvents();
  },
  load(count) {
    var started = Date.now();
    var r = [], m = [], upper = [], lower = [];
    var scale = this.updates % 2 ? 0.8 : 1;
    var showRange = this.showRange;
    // Synthetic fixtures are plain local arrays, not reactive page data.
    var baseR = [0,0,80,74,68,62,56,51,131,119,108,98,89,80,72,65,58];
    var baseM = [0,0,0,38,53,55,53,49,45,79,99,94,86,78,70,63,56];
    for (var i = 0; i < count; i++) {
      var x = i * 16 / (count - 1);
      var left = Math.floor(x);
      var right = Math.min(16, left + 1);
      var fraction = x - left;
      var rv = Math.round(scale * (baseR[left] + fraction * (baseR[right] - baseR[left])));
      var mv = Math.round(scale * (baseM[left] + fraction * (baseM[right] - baseM[left])));
      r.push(rv);
      m.push(mv);
      if (showRange) {
        upper.push(Math.round(rv * 1.2));
        lower.push(Math.round(rv * 0.8));
      }
    }
    var data = [
      {strokeColor: '#ffac50', gradient: false, data: r},
      {strokeColor: '#61c9ff', gradient: false, data: m}
    ];
    if (showRange) {
      data.push({strokeColor: '#eddf85', gradient: false, data: upper});
      data.push({strokeColor: '#9abf85', gradient: false, data: lower});
    }
    var elapsed = Date.now() - started;
    // Keep the old chart's binding valid until its conditional branch is removed.
    this['data' + count] = data;
    if (this.points !== count) this.selected = 0;
    this.points = count;
    this.status = count + ' x' + data.length + ' JS ' + elapsed + 'ms';
    this.showPoint();
  },
  prev() {
    this.selected = Math.max(0, this.selected - 1);
    this.showPoint();
  },
  next() {
    this.selected = Math.min(this.points - 1, this.selected + 1);
    this.showPoint();
  },
  showPoint() {
    var data = this['data' + this.points];
    this.detail = 'i' + this.selected + ' R' + data[0].data[this.selected] + ' M' + data[1].data[this.selected];
  }
};
