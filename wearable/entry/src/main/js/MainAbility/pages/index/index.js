import file from '@system.file';
import device from '@system.device';
import { product } from '../../common/product';

var watch = product($app.journal(file, function (fn, delay) {
  return setTimeout(fn, delay);
}, function (id) { clearTimeout(id); }), device, function () { return Date.now(); });

export default {
  data: {
    title: 'Caffeine Lab',
    value: 'P5',
    chart: '0px',
    lower: '43px',
    note: 'Loading...',
    bg: '#5e1927',
    track: '0px',
    minus: '',
    plus: '',
    b0: '',
    b1: '',
    b2: '',
    b3: '',
    b4: '',
    b5: '',
    b6: '',
    b7: '',
    b8: '',
    b9: '',
    b10: '',
    b11: '',
    b12: '',
    tone0: '#5e1927',
    tone1: '#5e1927',
    tone2: '#5e1927',
    tone3: '#5e1927',
    tone4: '#5e1927',
    tone5: '#5e1927',
    tone6: '#5e1927',
    tone7: '#5e1927',
    tone8: '#5e1927',
    tone9: '#5e1927',
    busy: false
  },
  onInit() { this.busy = false; },
  onShow() { watch.show(this); },
  onHide() { watch.hide(this); },
  onDestroy() { watch.hide(this); },
  plotTap(e) { watch.event(this, 'plot', e); },
  swipe(e) { if (e) watch.event(this, 'swipe', e.direction); },
  turn(e) { watch.event(this, 'turn', e); },
  k0() { watch.event(this, 'press', 0); },
  k1() { watch.event(this, 'press', 1); },
  k2() { watch.event(this, 'press', 2); },
  k3() { watch.event(this, 'press', 3); },
  k4() { watch.event(this, 'press', 4); },
  k5() { watch.event(this, 'press', 5); },
  k6() { watch.event(this, 'press', 6); },
  k7() { watch.event(this, 'press', 7); },
  k8() { watch.event(this, 'press', 8); },
  k9() { watch.event(this, 'press', 9); },
  k10() { watch.event(this, 'press', 10); },
  k11() { watch.event(this, 'press', 11); },
  k12() { watch.event(this, 'press', 12); },
  k13() { watch.event(this, 'press', 13); },
  k14() { watch.event(this, 'press', 14); },
  k15() { watch.event(this, 'press', 15); },
  k16() { watch.event(this, 'press', 16); }
};
