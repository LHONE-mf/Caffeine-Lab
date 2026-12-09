import file from '@system.file';

var uri = 'internal://app/p0_safe.txt';

function payload(size) {
  var text = '0123456789ABCDEF';
  while (text.length < size) text += text;
  return text;
}

export default {
  data: {
    title: 'P0 Safe',
    status: 'Ready - no writes',
    detail: '128 bytes',
    timeText: '-- ms',
    size: 128,
    phase: 'write',
    busy: false
  },
  write() {
    if (this.phase === 'write') this.run('Write');
  },
  read() {
    if (this.phase === 'read') this.run('Read');
  },
  remove() {
    if (this.phase === 'next') this.run('Delete');
  },
  next() {
    if (this.busy || this.phase !== 'next' || this.size >= 1024) return;
    this.size *= 2;
    this.detail = this.size + ' bytes';
    this.status = 'Ready - write';
    this.timeText = '-- ms';
    this.phase = 'write';
  },
  run(action) {
    if (this.busy) return;
    this.busy = true;
    this.status = action + ' pending';
    this.timeText = '-- ms';
    var page = this;
    var start = Date.now();
    var finished = false;
    function finish(status, phase) {
      if (finished) return;
      finished = true;
      page.status = status;
      page.timeText = (Date.now() - start) + ' ms';
      page.phase = phase;
      page.busy = false;
    }
    var options = {
      uri: uri,
      success: function (data) {
        if (action === 'Write') finish('Write OK', 'read');
        else if (action === 'Delete') finish('Delete OK', 'done');
        else if (data && data.text === payload(page.size)) finish('Read EXACT', 'next');
        else finish('Read MISMATCH', 'failed');
      },
      fail: function (message, code) {
        finish(action + ' FAIL ' + code, 'failed');
      }
    };
    try {
      if (action === 'Read') {
        options.position = 0;
        options.length = this.size + 1;
        file.readText(options);
      } else if (action === 'Delete') {
        file.delete(options);
      } else {
        options.text = payload(this.size);
        options.append = false;
        file.writeText(options);
      }
    } catch (error) {
      finish(action + ' THROW', 'failed');
    }
  }
};
