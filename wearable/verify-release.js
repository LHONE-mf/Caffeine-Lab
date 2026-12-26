const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { targets } = require('./compact-lite.cjs');

const bundle = 'com.lhonemf.caffeinelab';
const version = { code: 32, name: '0.1.31' };
const deviceType = ['liteWearable'];
const mainAbility = '.MainAbility';
const pages = ['pages/index/index'];
const label = '$string:MainAbility_label';
const distro = { deliveryWithInstall: true, moduleName: 'entry', moduleType: 'entry' };
const pack = {
  summary: {
    app: { bundleName: bundle, version },
    modules: [{ mainAbility, deviceType, abilities: [{ name: mainAbility, label, visible: true }], distro }]
  },
  packages: [{ deviceType, moduleType: 'entry', deliveryWithInstall: true, name: 'entry-default' }]
};

function read(archive, name) {
  return execFileSync('unzip', ['-p', archive, name]);
}

function checkEntries(archive, expected) {
  const names = execFileSync('unzip', ['-Z1', archive], { encoding: 'utf8' }).trimEnd().split('\n');
  assert.deepEqual(names.sort(), expected.sort());
}

module.exports = function readRelease(filename) {
  const app = path.resolve(filename);
  checkEntries(app, ['entry-default.hap', 'pack.info', 'pac.json']);
  assert.deepEqual(JSON.parse(read(app, 'pack.info')), pack);
  assert.deepEqual(JSON.parse(read(app, 'pac.json')), { dataProcess: [], specialAPIs: [], dependencies: [] });
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lite-'));
  const hap = path.join(dir, 'entry-default.hap');
  const files = new Map();
  try {
    fs.writeFileSync(hap, read(app, 'entry-default.hap'));
    const media = 'assets/entry/resources/base/media/';
    const names = ['config.json', 'pack.info', 'assets/entry/resources.index',
      ...['icon.png', 'icon_small.png'].flatMap(icon => [media + icon, media + icon + '.bin']),
      'assets/js/MainAbility/manifest.json', 'assets/js/MainAbility/image_convert_result.txt',
      ...targets.map(name => name.slice(1))];
    checkEntries(hap, names);
    for (const name of names) {
      const bytes = read(hap, name);
      assert(bytes.length > 0, name);
      if (name.endsWith('.js')) {
        console.log(name, bytes.length);
        assert(bytes.length <= 49152, name);
      }
      files.set(name.startsWith('assets/') ? '/' + name : name, bytes);
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  assert.deepEqual(JSON.parse(files.get('pack.info')), pack);
  assert.deepEqual(JSON.parse(files.get('/assets/js/MainAbility/manifest.json')), {
    deviceType, pages, appName: label, appID: bundle, minPlatformVersion: 18,
    versionName: version.name, versionCode: version.code
  });
  // Pin the complete FA profile, including the absence of permissions and debug flags.
  assert.deepEqual(JSON.parse(files.get('config.json')), {
    app: { bundleName: bundle, version, vendor: 'LHONE-mf', appEnvironments: [],
      apiVersion: { compileSdkType: 'HarmonyOS', compatible: 50100018, compileSdkVersion: '6.0.1.112',
        releaseType: 'Release', target: 60001021 } },
    deviceConfig: {},
    module: { deviceType, mainAbility, distro, package: bundle, js: [{ name: mainAbility, pages }],
      abilities: [{ name: mainAbility, label, visible: true, srcPath: 'MainAbility', srcLanguage: 'js',
        type: 'page', icon: '$media:icon', description: '$string:MainAbility_desc',
        iconId: 16777218, descriptionId: 16777216, labelId: 16777217 }] }
  });
  return { bundle, files };
};
