import { remainingMg, consumedMg, hoursUntilBelow } from '../../common/caffeine';

var doses = [];
var thresholdMg = 25;

export default {
  data: {
    title: 'CaffeineLab',
    todayText: 'Today: 0 mg',
    remainingText: '0 mg',
    thresholdText: 'Below 25 mg',
    sessionText: 'Session only'
  },
  onInit() {
    this.refresh();
  },
  onShow() {
    this.refresh();
  },
  refresh() {
    var now = Date.now();
    var start = new Date(now);
    start.setHours(0, 0, 0, 0);
    var total = consumedMg(doses, start.getTime(), now + 1);
    var remaining = remainingMg(doses, now);
    var minutes = Math.ceil(hoursUntilBelow(doses, now, thresholdMg) * 60);
    this.todayText = 'Today: ' + Math.round(total) + ' mg';
    this.remainingText = Math.round(remaining) + ' mg';
    this.thresholdText = minutes === 0 ? 'Below 25 mg' :
      '25 mg in ' + Math.floor(minutes / 60) + 'h ' + (minutes % 60) + 'm';
  },
  addDose(mg) {
    doses.push({mg: mg, at: Date.now()});
    this.refresh();
  },
  add60() { this.addDose(60); },
  add100() { this.addDose(100); },
  add150() { this.addDose(150); },
  undo() {
    if (doses.length) doses.pop();
    this.refresh();
  }
};
