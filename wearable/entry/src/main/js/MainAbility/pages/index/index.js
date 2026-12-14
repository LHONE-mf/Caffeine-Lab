import file from '@system.file';
import { product } from '../../common/product';

var journal = product(file, function (fn, delay) {
  return setTimeout(fn, delay);
}, function (id) { clearTimeout(id); });

export default {
  data: {
    title: 'Caffeine Lab',
    todayText: 'Today: --',
    remainingText: '--',
    thresholdText: 'Loading...',
    limitText: 'Limit --',
    status: 'P3 / Loading',
    menuText: 'Drinks',
    leftText: '+60',
    middleText: '+100',
    rightText: '+150',
    caption: 'Remaining (estimate)',
    undoText: 'Undo last',
    busy: false
  },
  onInit() { this.busy = false; },
  onShow() { this.reload(); },
  onHide() { journal.cancel(); this.busy = false; },
  onDestroy() { journal.cancel(); this.busy = false; },
  menu() { journal.execute(this, 'menu', 0, Date.now()); },
  reload() { journal.execute(this, 'load', 0, Date.now()); },
  add60() { journal.execute(this, 'add', 60, Date.now()); },
  add100() { journal.execute(this, 'add', 100, Date.now()); },
  add150() { journal.execute(this, 'add', 150, Date.now()); },
  undo() { journal.execute(this, 'undo', 0, Date.now()); },
  limit() { journal.execute(this, 'limit', 0, Date.now()); }
};
