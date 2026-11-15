import { Buffer } from 'buffer';

export const process = {
  env: { NODE_ENV: 'production' },
  platform: 'android',
  arch: 'arm64',
  pid: 1,
  execPath: 'node',
  versions: { mobile: '1', node: '22.0.0' },
  cwd: () => '/data',
  nextTick: (f, ...a) => queueMicrotask(() => f(...a)),
  resourcesPath: '/data',
  on: () => {},
  removeListener: () => {},
  emit: () => false,
  exit: () => {},
};

export const __dirname = '/data';
export const __filename = '/data/server.js';
export const global = typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this);
export const setImmediate = (fn, ...args) => setTimeout(fn, 0, ...args);
export const clearImmediate = (id) => clearTimeout(id);

if (typeof globalThis !== 'undefined') {
  globalThis.global = globalThis;
  if (!globalThis.__dirname) globalThis.__dirname = '/data';
  if (!globalThis.__filename) globalThis.__filename = '/data/server.js';
  if (!globalThis.setImmediate) globalThis.setImmediate = (fn, ...args) => setTimeout(fn, 0, ...args);
  if (!globalThis.clearImmediate) globalThis.clearImmediate = (id) => clearTimeout(id);
  if (!globalThis.process) globalThis.process = process;
  if (!globalThis.Buffer) globalThis.Buffer = Buffer;
}

export { Buffer };
