import { runtime } from './common/runtime';
import { files } from './common/test-fixture';

const prefix = 'p6test_';
const base = 'internal://app/' + prefix;
function read(o) {
  const key = o.uri.slice(base.length,-5);
  const text = files[key==='b'?'a':key];
  if (o.uri===base+key+'.json' && text) o.success({text:text});
  else o.fail('Fixture',301);
}
function reject(o) { o.fail('TEST read only',302); }

export default {
  onCreate() {},
  onDestroy() {},
  testNow() { return new Date(2026,11,16,12).getTime(); },
  journal(file, later, clear) {
    return runtime({readText:read,writeText:reject,delete:reject},later,clear,prefix);
  }
};
