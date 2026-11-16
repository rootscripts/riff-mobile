import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const shim = (n) => join(root, 'scripts', 'mobile', 'shims', `${n}.js`);

const swapServerLocals = {
  name: 'riff-mobile-swaps',
  setup(b) {
    const isServer = (importer) => importer && importer.replace(/\\/g, '/').endsWith('/src/server/server.js');
    b.onResolve({ filter: /^\.\.\/shared\/(platform|logger|audio-output)$/ }, (a) => (
      isServer(a.importer) ? { path: shim(a.path.split('/').pop()) } : undefined
    ));
    b.onResolve({ filter: /^\.\/tools$/ }, (a) => (
      isServer(a.importer) ? { path: shim('tools') } : undefined
    ));
  },
};

const rendererAssets = join(root, 'src', 'renderer', 'assets');
const rootAssets = join(root, 'assets');
if (existsSync(rootAssets)) {
  rmSync(rendererAssets, { recursive: true, force: true });
  mkdirSync(rendererAssets, { recursive: true });
  cpSync(rootAssets, rendererAssets, { recursive: true });
}

await build({
  entryPoints: [join(root, 'scripts', 'mobile', 'bridge.js')],
  outfile: join(root, 'src', 'renderer', 'modules', 'mobile-bridge.js'),
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['chrome110'],
  minify: false,
  legalComments: 'none',
  banner: {
    js: `if (typeof window !== "undefined" && ((!/Electron/i.test(navigator.userAgent || "") && (!window.electronAPI && !window.process?.versions?.electron)) || window.androidBridge || window.Capacitor || (window.webkit && window.webkit.messageHandlers))) {
  if (typeof globalThis !== "undefined") {
    globalThis.global = globalThis;
    globalThis.__dirname = "/data";
    globalThis.__filename = "/data/server.js";
    if (!globalThis.setImmediate) globalThis.setImmediate = (fn, ...args) => setTimeout(fn, 0, ...args);
    if (!globalThis.clearImmediate) globalThis.clearImmediate = (id) => clearTimeout(id);
  }`,
  },
  footer: {
    js: '}',
  },
  alias: {
    fs: shim('fs'),
    http: shim('http'),
    https: shim('https'),
    child_process: shim('child_process'),
    os: shim('os'),
    url: shim('url'),
    string_decoder: shim('string_decoder'),
    crypto: shim('crypto'),
    electron: shim('electron'),
    dns: shim('dns'),
    net: shim('net'),
    path: 'path-browserify',
    events: 'events',
    buffer: 'buffer',
  },
  inject: [join(root, 'scripts', 'mobile', 'globals.js')],
  define: {
    'process.env.NODE_ENV': '"production"',
    'require.main': 'undefined',
    '__dirname': '"/data"',
    '__filename': '"/data/server.js"',
    'global': 'globalThis',
  },
  plugins: [swapServerLocals],
  logLevel: 'warning',
});
