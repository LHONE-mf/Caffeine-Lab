import test from 'node:test';
import assert from 'node:assert/strict';
import lite from '../../wearable/compact-lite.cjs';

test('Lite limit counts uncompressed UTF-8 bytes for each script',()=>{
  const full=Buffer.from('中'.repeat(15000));
  lite.checkSize('app.js',full);
  for (const name of [...lite.targets,'i18n/ru.js']) {
    assert.throws(()=>lite.checkSize(name,Buffer.concat([full,Buffer.of(32)])),/Lite JS size: .* 45001/);
    assert.throws(()=>lite.checkSize(name,Buffer.alloc(0)),/Lite JS size/);
  }
});
