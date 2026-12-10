import file from '@system.file';

var uri = 'internal://app/p0_utf8.json';
var prefix = '{"s":"';
var tail = 'я茶Z"}';
var byteLength = 4103;

function firstPart() {
  var ascii = '0123456789ABCDEF';
  while (ascii.length < 4096) ascii += ascii;
  return prefix + ascii.slice(0, 4095 - prefix.length);
}

var steps = ['Write JSON', 'Get bytes', 'Read first', 'Read tail', 'Read EOF'];

export default {
  data: {
    title: 'P0 UTF8',
    status: 'Ready - no writes',
    detail: '1/5 Write JSON',
    timeText: '-- ms',
    step: 0,
    busy: false,
    stopped: false,
    splitDone: false
  },
  advance() {
    if (this.busy || this.stopped || this.step >= steps.length) return;
    this.run(steps[this.step]);
  },
  split() {
    if (this.busy || this.stopped || this.step !== steps.length || this.splitDone) return;
    this.run('Split byte');
  },
  run(action) {
    if (this.busy) return;
    this.busy = true;
    this.status = action + ' pending';
    this.timeText = '-- ms';
    var page = this;
    var start = Date.now();
    var finished = false;
    function finish(status, passed) {
      if (finished) return;
      finished = true;
      page.status = status;
      page.timeText = (Date.now() - start) + ' ms';
      if (action === 'Split byte') {
        page.splitDone = true;
        page.detail = 'File retained';
      } else if (passed) {
        page.step++;
        page.detail = page.step === steps.length ? 'Done - Split optional' : (page.step + 1) + '/5 ' + steps[page.step];
      } else {
        page.stopped = true;
        page.detail = 'STOP - report';
      }
      page.busy = false;
    }
    var options = {
      uri: uri,
      success: function (data) {
        if (finished) return;
        if (action === 'Write JSON') finish('Write OK', true);
        else if (action === 'Get bytes') {
          if (data && data.length === byteLength && data.type === 'file') finish('Get 4103 OK', true);
          else finish('Get M ' + (data ? data.length : '?'), false);
        } else if (action === 'Read first' || action === 'Read tail') {
          var exact = !!data && data.text === (action === 'Read first' ? firstPart() : tail);
          var label = action === 'Read first' ? 'First' : 'Tail';
          finish(label + (exact ? ' EXACT' : ' MISMATCH'), exact);
        }
        else if (action === 'Read EOF') {
          if (data && data.text === '') finish('EOF EMPTY', true);
          else finish('EOF OTHER', false);
        } else {
          var text = data && data.text;
          if (text === '') finish('Split EMPTY', true);
          else if (text === '\uFFFD') finish('Split REPLACE', true);
          else finish('Split chars ' + (typeof text === 'string' ? text.length : '?'), true);
        }
      },
      fail: function (message, code) {
        finish(action + ' FAIL ' + code, false);
      }
    };
    try {
      if (action === 'Write JSON') {
        options.text = firstPart() + tail;
        options.append = false;
        file.writeText(options);
      } else if (action === 'Get bytes') {
        options.recursive = false;
        file.get(options);
      } else {
        options.position = action === 'Read first' ? 0 : (action === 'Read EOF' ? byteLength : 4095);
        options.length = action === 'Read first' ? 4095 : (action === 'Read tail' ? 8 : 1);
        file.readText(options);
      }
    } catch (error) {
      finish(action + ' THROW', false);
    }
  }
};
