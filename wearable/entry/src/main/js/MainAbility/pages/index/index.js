export default {
  data: {
    title: 'P0 Input 3',
    entry: '0',
    result: 'Enter / OK',
    status: 'Keypad only'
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
    var value = this.entry;
    var dot = value.indexOf('.');
    var whole = dot < 0 ? value : value.slice(0, dot);
    var fraction = dot < 0 ? '' : value.slice(dot + 1);
    var valid = whole.length >= 1 && whole.length <= 3 &&
      (dot < 0 || (fraction.length >= 1 && fraction.length <= 2));
    var digits = whole + fraction;
    for (var i = 0; valid && i < digits.length; i++) {
      var c = digits.charCodeAt(i);
      if (c < 48 || c > 57) valid = false;
    }
    if (!valid) {
      this.result = 'Incomplete number';
      return;
    }
    this.result = 'OK: ' + Number(this.entry);
  },
  clear() {
    this.entry = '0';
    this.result = 'Not confirmed';
  }
};
