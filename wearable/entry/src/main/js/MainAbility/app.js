import { runtime } from './common/runtime';

export default {
  onCreate() {},
  onDestroy() {},
  // Isolated, persistent test files for this build only. Never erase cl2_.
  journal(file, later, clear) { return runtime(file, later, clear, 'cf10_'); }
};
