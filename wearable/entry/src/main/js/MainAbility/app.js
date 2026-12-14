import { runtime } from './common/runtime';

export default {
  onCreate() {},
  onDestroy() {},
  journal(file, later, clear) { return runtime(file, later, clear); }
};
