import { quickDose, sessionSummary } from '../../common/caffeine';

var doses = [];

export default {
  data: {
    title: 'Caffeine Lab',
    todayText: 'Today: 0 mg',
    remainingText: '0 mg',
    thresholdText: 'At or below 25 mg',
    sessionText: 'P1 / Session only'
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
    try {
      var summary = sessionSummary(doses, start.getTime(), now);
      var remaining = summary.remaining;
      var minutes = summary.goal.minutes;
      this.todayText = 'Today: ' + summary.today + ' mg';
      this.remainingText = remaining > 0 && remaining < 1 ? '<1 mg' : Math.round(remaining) + ' mg';
      this.thresholdText = summary.goal.reason === 'over-48h' ? '25 mg in >48h' :
        minutes === 0 ? 'At or below 25 mg' :
        '25 mg in ' + Math.floor(minutes / 60) + 'h ' + (minutes % 60) + 'm';
    } catch (error) {
      this.todayText = 'Today: --';
      this.remainingText = '--';
      this.thresholdText = 'Calculation error';
    }
  },
  addDose(mg) {
    doses.push(quickDose(mg, Date.now()));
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
