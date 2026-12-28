import { hvigor } from '@ohos/hvigor';
import { legacyAppTasks } from '@ohos/hvigor-ohos-plugin';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const mode = hvigor.getParameter().getExtParam('buildMode');
if (mode === 'release' || mode === 'debug') {
  hvigor.nodesEvaluated(() => {
    const entry = hvigor.getRootNode().getSubNodeByName('entry')!;
    const intermediates = join(entry.getNodePath(), 'build/default/intermediates');
    // Lite input schema excludes package. Hvigor 6.21.1 inserts a sample ID.
    if (mode === 'release') entry.getTaskByName('default@LegacyMergeProfile')!.afterRun(() => {
      const file = join(intermediates, 'merge_profile/default/config.json');
      const config = JSON.parse(readFileSync(file, 'utf8'));
      config.module.package = config.app.bundleName;
      writeFileSync(file, JSON.stringify(config));
    });
    entry.getTaskByName('default@LegacyCompileLiteJS')!.afterRun(() => {
      execFileSync(process.execPath, [join(entry.getNodePath(), '../compact-lite.cjs'),
        join(intermediates, 'loader_out_lite/default')], { stdio: 'inherit' });
    });
  });
}

export default { system: legacyAppTasks, plugins: [] };
