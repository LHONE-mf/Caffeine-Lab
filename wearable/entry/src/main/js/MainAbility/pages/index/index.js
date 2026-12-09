import file from '@system.file';

var uri = 'internal://app/p0_storage.txt';
var sampleA = '{"id":"A","text":"ASCII-1234567890 Привет 咖啡"}';
var sampleB = '{"id":"B","text":"OK я 茶"}';

export default {
  data: {
    title: 'P0 Storage',
    status: 'Ready - no writes',
    detail: 'Synthetic file only',
    timeText: '-- ms',
    busy: false
  },
  writeA() { this.run('Write A', sampleA); },
  writeB() { this.run('Write B', sampleB); },
  read() { this.run('Read'); },
  remove() { this.run('Delete'); },
  run(action, text) {
    if (this.busy) return;
    this.busy = true;
    this.status = action + ' pending';
    this.detail = 'Waiting for callback';
    this.timeText = '-- ms';
    var page = this;
    var start = Date.now();
    var finished = false;
    function finish(status, detail) {
      if (finished) return;
      finished = true;
      page.status = status;
      page.detail = detail;
      page.timeText = (Date.now() - start) + ' ms';
      page.busy = false;
    }
    var options = {
      uri: uri,
      success: function (data) {
        if (action !== 'Read') {
          finish(action + ' OK', 'Callback success');
        } else if (data && data.text === sampleA) {
          finish('Read A EXACT', 'Full text matches A');
        } else if (data && data.text === sampleB) {
          finish('Read B EXACT', 'Full text matches B');
        } else {
          var length = data && typeof data.text === 'string' ? data.text.length : '?';
          finish('Read MISMATCH', 'Chars: ' + length);
        }
      },
      fail: function (message, code) {
        finish(action + ' FAIL ' + code, String(message).slice(0, 40));
      }
    };
    try {
      if (action === 'Read') {
        options.position = 0;
        options.length = 4096;
        file.readText(options);
      } else if (action === 'Delete') {
        file.delete(options);
      } else {
        options.text = text;
        options.append = false;
        file.writeText(options);
      }
    } catch (error) {
      finish(action + ' THROW', String(error).slice(0, 40));
    }
  }
};
