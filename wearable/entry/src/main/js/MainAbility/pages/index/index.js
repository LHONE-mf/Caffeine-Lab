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

var copyUri = 'internal://app/p0_utf8_copy.json';
var movedUri = 'internal://app/p0_utf8_moved.json';
var steps = [
  ['Old size', 'get', uri],
  ['Old first', 'readText', uri, 0, 4095],
  ['Old tail', 'readText', uri, 4095, 8],
  ['Copy', 'copy', uri, copyUri],
  ['Copy size', 'get', copyUri],
  ['Copy first', 'readText', copyUri, 0, 4095],
  ['Copy tail', 'readText', copyUri, 4095, 8],
  ['Move', 'move', copyUri, movedUri],
  ['Moved away', 'get', copyUri],
  ['Moved size', 'get', movedUri],
  ['Moved first', 'readText', movedUri, 0, 4095],
  ['Moved tail', 'readText', movedUri, 4095, 8]
];

export default {
  data: {
    title: 'P0 Update',
    status: 'Ready - no writes',
    detail: '1/12 Old size',
    timeText: '-- ms',
    step: 0,
    busy: false,
    stopped: false
  },
  advance() {
    if (this.busy || this.stopped || this.step >= steps.length) return;
    var step = steps[this.step];
    var label = step[0];
    var method = step[1];
    this.busy = true;
    this.status = label + ' pending';
    this.timeText = '-- ms';
    var page = this;
    var start = Date.now();
    var finished = false;
    function finish(status, passed) {
      if (finished) return;
      finished = true;
      page.status = status;
      page.timeText = (Date.now() - start) + ' ms';
      if (passed) {
        page.step++;
        page.detail = page.step === steps.length ? 'Done - files retained' : (page.step + 1) + '/12 ' + steps[page.step][0];
      } else {
        page.stopped = true;
        page.detail = 'STOP - report';
      }
      page.busy = false;
    }
    var options = {
      success: function (data) {
        if (finished) return;
        var exact;
        if (label === 'Moved away') {
          finish('Source still exists', false);
          return;
        }
        if (method === 'get') exact = !!data && data.type === 'file' && data.length === byteLength;
        else if (method === 'readText') exact = !!data && data.text === (step[3] === 0 ? firstPart() : tail);
        else exact = data === step[3];
        finish(label + (exact ? ' OK' : ' MISMATCH'), exact);
      },
      fail: function (message, code) {
        if (label === 'Moved away' && code === 301) finish('Moved away OK', true);
        else finish(label + ' FAIL ' + code, false);
      }
    };
    try {
      if (method === 'copy' || method === 'move') {
        options.srcUri = step[2];
        options.dstUri = step[3];
      } else {
        options.uri = step[2];
        if (method === 'get') options.recursive = false;
        else {
          options.position = step[3];
          options.length = step[4];
        }
      }
      if (method === 'get') file.get(options);
      else if (method === 'readText') file.readText(options);
      else if (method === 'copy') file.copy(options);
      else file.move(options);
    } catch (error) {
      finish(label + ' THROW', false);
    }
  }
};
