import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import profile from '../wearable/entry/src/main/config.json' with { type: 'json' };

function field(text, width = 4) {
  const size = Buffer.alloc(width);
  size.writeUIntBE(Buffer.byteLength(text), width - 4, 4);
  return Buffer.concat([size, Buffer.from(text)]);
}

test('BIN rejects requested permissions before checking resources', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lite-profile-'));
  function verify(name, permissions) {
    const config = {
      app: { ...profile.app, apiVersion: { target: 21, compatible: 18 } },
      module: { reqPermissions: permissions }
    };
    const file = join(dir, name);
    writeFileSync(file, Buffer.concat([
      Buffer.from([0xbe]), field(profile.app.bundleName), field('config.json'), field(''),
      field(JSON.stringify(config), 8)
    ]), { flag: 'wx' });
    const result = spawnSync(process.execPath, ['wearable/verify-smoke-bin.js', file], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    return result.stderr;
  }
  assert.match(verify('control.bin'), /Missing resources index/);
  assert.match(verify('network.bin', [{ name: 'ohos.permission.INTERNET' }]), /Unexpected requested permissions/);
});
