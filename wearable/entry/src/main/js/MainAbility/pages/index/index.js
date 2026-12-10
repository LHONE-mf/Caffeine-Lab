import file from '@system.file';

var uri = 'internal://app/p0_16k.txt';

function chunk(size, position) {
  var text = '0123456789ABCDE' + String(position / 4096);
  while (text.length < size) text += text;
  return text;
}

function payload(size) {
  var text = '';
  for (var position = 0; position < size; position += 4096) {
    text += chunk(Math.min(4096, size - position), position);
  }
  return text;
}

export default {
  data: {
    title: 'P0 16K',
    status: 'Ready - no writes',
    detail: '2048 bytes',
    timeText: '-- ms',
    size: 2048,
    offset: 0,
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
    if (this.busy || this.phase !== 'next' || this.size >= 16384) return;
    this.size *= 2;
    this.offset = 0;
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
    var position = this.offset;
    var length = Math.min(4096, this.size - position);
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
        if (finished) return;
        if (action === 'Write') {
          finish('Write OK', 'read');
        } else if (action === 'Delete') {
          finish('Delete OK', 'done');
        } else if (!data || data.text !== chunk(length, position)) {
          finish('Read MISMATCH', 'failed');
        } else if (position + length === page.size) {
          page.detail = page.size + ' bytes';
          finish('Read EXACT', 'next');
        } else {
          page.offset = position + length;
          page.detail = page.size + ' B @' + page.offset;
          finish('Part EXACT', 'read');
        }
      },
      fail: function (message, code) {
        finish(action + ' FAIL ' + code, 'failed');
      }
    };
    try {
      if (action === 'Read') {
        options.position = position;
        options.length = Math.min(4096, length + (position + length === this.size ? 1 : 0));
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
