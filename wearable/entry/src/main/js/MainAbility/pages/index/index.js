import file from '@system.file';

var uri = 'internal://app/p0_size.txt';
var sizes = [1024, 2048, 4096, 4097, 8192, 16384];
var results = [];
var pageNumber = 0;

function ascii(size) {
  var text = '';
  for (var i = 0; i < size; i += 16) {
    text += ('00000000' + i).slice(-8) + 'abcdefgh';
  }
  return text.slice(0, size);
}

function request(method, options, done) {
  var start = Date.now();
  var finished = false;
  function finish(ok, text, error) {
    if (finished) return;
    finished = true;
    done(ok, text, error, Date.now() - start);
  }
  options.uri = uri;
  options.success = function (data) {
    finish(true, data && data.text, '');
  };
  options.fail = function (message, code) {
    finish(false, '', String(code));
  };
  try {
    if (method === 'write') file.writeText(options);
    else if (method === 'read') file.readText(options);
    else file.delete(options);
  } catch (error) {
    if (finished) throw error;
    finish(false, '', 'THROW');
  }
}

function sizeCase(size, done) {
  var text = ascii(size);
  request('write', {text: text, append: false}, function (ok, value, error, writeMs) {
    if (!ok) {
      done(size + ' W!' + error);
      return;
    }
    var readMs = 0;
    function chunk(position) {
      var length = Math.min(4096, size - position);
      request('read', {position: position, length: length}, function (ok, value, error, ms) {
        readMs += ms;
        if (!ok) done(size + ' R@' + position + '!' + error);
        else if (value !== text.slice(position, position + length)) done(size + ' M@' + position);
        else if (position + length < size) chunk(position + length);
        else done(size + ' OK ' + writeMs + '/' + readMs);
      });
    }
    chunk(0);
  });
}

function oversized(done) {
  var text = ascii(8192);
  request('write', {text: text, append: false}, function (ok, value, error) {
    if (!ok) {
      done('L4097 W!' + error);
      return;
    }
    request('read', {position: 0, length: 4097}, function (ok, value, error) {
      if (!ok) done('L4097 FAIL ' + error);
      else if (value === text.slice(0, 4097)) done('L4097 EXACT');
      else done('L4097 OTHER ' + (typeof value === 'string' ? value.length : '?'));
    });
  });
}

function unicode(done) {
  var prefix = ascii(4095);
  var tail = 'я茶Z';
  request('write', {text: prefix + tail, append: false}, function (ok, value, error) {
    if (!ok) {
      done('UTF8 W!' + error);
      return;
    }
    request('read', {position: 0, length: 4095}, function (ok, value, error) {
      if (!ok || value !== prefix) {
        done('UTF8 prefix ' + (ok ? 'M' : error));
        return;
      }
      request('read', {position: 4095, length: 6}, function (ok, value, error) {
        if (!ok || value !== tail) {
          done('UTF8 aligned ' + (ok ? 'M' : error));
          return;
        }
        request('read', {position: 0, length: 4096}, function (ok, first, error) {
          if (!ok) {
            done('UTF8 OK split1!' + error);
            return;
          }
          request('read', {position: 4096, length: 5}, function (ok, second, error) {
            if (!ok) done('UTF8 OK split2!' + error);
            else done('UTF8 OK split ' + (first + second === prefix + tail ? 'EXACT' : 'M'));
          });
        });
      });
    });
  });
}

export default {
  data: {
    title: 'P0 Size',
    status: 'Ready - no writes',
    row1: '--',
    row2: '--',
    row3: '--',
    row4: '--',
    pageText: '1/2',
    busy: false
  },
  next() {
    pageNumber = 1 - pageNumber;
    this.showResults();
  },
  showResults() {
    var offset = pageNumber * 4;
    this.row1 = results[offset] || '--';
    this.row2 = results[offset + 1] || '--';
    this.row3 = results[offset + 2] || '--';
    this.row4 = results[offset + 3] || '--';
    this.pageText = (pageNumber + 1) + '/2';
  },
  run() {
    if (this.busy) return;
    this.busy = true;
    results = [];
    pageNumber = 0;
    this.status = 'Running 0/8';
    this.showResults();
    var page = this;
    function next(result) {
      if (result) results.push(result);
      page.status = 'Running ' + results.length + '/8';
      page.showResults();
      if (results.length < sizes.length) sizeCase(sizes[results.length], next);
      else if (results.length === 6) oversized(next);
      else if (results.length === 7) unicode(next);
      else {
        request('delete', {}, function (ok, value, error) {
          page.status = ok || error === '301' ? 'Done - W/R ms' : 'Cleanup !' + error;
          page.busy = false;
        });
      }
    }
    next();
  }
};
