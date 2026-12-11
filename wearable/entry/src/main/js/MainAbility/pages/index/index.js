export default {
  data: {
    title: 'P0 Gestures',
    pageText: 'Page 2 / 3',
    swipeText: 'Swipe 0',
    focusText: 'Crown: not requested',
    valueText: 'Slider: 50 / events 0',
    pageIndex: 2,
    swipes: 0,
    changes: 0,
    lastValue: 50,
    focused: false,
    focusFailed: false
  },
  move(delta) {
    this.pageIndex = Math.max(1, Math.min(3, this.pageIndex + delta));
    this.pageText = 'Page ' + this.pageIndex + ' / 3';
  },
  prev() { this.move(-1); },
  next() { this.move(1); },
  swipe(event) {
    var direction = event && event.direction;
    if (direction !== 'left' && direction !== 'right' &&
        direction !== 'up' && direction !== 'down') return;
    this.swipes++;
    this.swipeText = 'Swipe ' + this.swipes + ' / ' + direction;
    if (direction === 'left') this.next();
    if (direction === 'right') this.prev();
  },
  focus() {
    if (this.focused || this.focusFailed) return;
    try {
      var slider = this.$refs.knob;
      if (!slider || typeof slider.rotation !== 'function') {
        this.focusText = 'Crown API missing';
        this.focusFailed = true;
        return;
      }
      slider.rotation({focus:true});
      this.focused = true;
      this.focusText = 'Crown: requested';
    } catch (e) {
      this.focusText = 'Crown focus failed';
      this.focusFailed = true;
    }
  },
  release() {
    if (!this.focused) return;
    try {
      this.$refs.knob.rotation({focus:false});
      this.focused = false;
      this.focusText = 'Crown: released';
    } catch (e) {
      this.focusText = 'Release failed / exit';
      this.focusFailed = true;
      this.focused = false;
    }
  },
  onHide() { this.release(); },
  onDestroy() { this.release(); },
  changed(event) {
    var value = event && event.value;
    if (typeof value !== 'number' || !isFinite(value) || value < 0 || value > 100) return;
    if (value === this.lastValue) return;
    this.lastValue = value;
    this.changes++;
    this.valueText = 'Slider: ' + value + ' / events ' + this.changes;
  }
};
