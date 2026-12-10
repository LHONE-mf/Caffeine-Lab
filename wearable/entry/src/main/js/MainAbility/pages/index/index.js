export default {
  data: {
    title: 'P0 Chart',
    status: '2 lines - tap chart',
    detail: 'R orange / M blue',
    taps: 0,
    showRange: false,
    lineOps: {
      xAxis: {min: 0, max: 16, axisTick: 4, display: true, color: '#b0b0b0'},
      yAxis: {min: 0, max: 160, axisTick: 4, display: true, color: '#b0b0b0'},
      series: {lineStyle: {width: '2px', smooth: false}}
    },
    lineData: [
      {strokeColor: '#ffac50', gradient: false, data: [0,0,80,74,68,62,56,51,131,119,108,98,89,80,72,65,58]},
      {strokeColor: '#61c9ff', gradient: false, data: [0,0,0,38,53,55,53,49,45,79,99,94,86,78,70,63,56]}
    ]
  },
  tap() {
    this.taps++;
    this.status = 'Chart tap ' + this.taps;
  },
  range() {
    var data = this.lineData.slice(0, 2);
    if (!this.showRange) {
      data.push({strokeColor: '#eddf85', gradient: false, data: [0,0,96,89,82,74,67,61,157,143,130,118,107,96,86,78,70]});
      data.push({strokeColor: '#9abf85', gradient: false, data: [0,0,64,59,54,50,45,41,105,95,86,78,71,64,58,52,46]});
    }
    this.lineData = data;
    this.showRange = !this.showRange;
    this.status = this.showRange ? '4 lines - tap chart' : '2 lines - tap chart';
    this.detail = this.showRange ? 'R bounds added' : 'R orange / M blue';
  }
};
