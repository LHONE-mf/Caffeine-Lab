import { runtime } from './common/runtime';

export default {
  onCreate() {},
  onDestroy() {},
  // Keep the installed F07 journal and settings across the cursor update.
  journal(file, later, clear) { return runtime(file, later, clear, 'cf16_'); }
};
