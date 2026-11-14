import { Buffer } from 'buffer';
export const process = {
  env: {},
  platform: 'android',
  arch: 'arm64',
  pid: 1,
  execPath: 'node',
  versions: { mobile: '1' },
  cwd: () => '/',
  nextTick: (f, ...a) => queueMicrotask(() => f(...a)),
  resourcesPath: '/',
};
export { Buffer };
