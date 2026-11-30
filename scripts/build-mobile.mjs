import { build } from 'esbuild';
import { cpSync, existsSync, mkdirSync, rmSync, readFileSync } from 'node:fs';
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
} else {
  mkdirSync(rendererAssets, { recursive: true });
}

await build({
  stdin: {
    contents: "import '@braccato/core/element';\nimport * as braccatoParsers from '@braccato/parsers';\nif (typeof window !== 'undefined') { window.__riffBraccatoParsers = braccatoParsers; }",
    resolveDir: root,
    loader: 'js',
  },
  outfile: join(rendererAssets, 'braccato-element.js'),
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['chrome110'],
  minify: false,
  legalComments: 'none',
  logLevel: 'warning',
});

await build({
  stdin: {
    contents: "@import '@braccato/core/styles/variables.css';\n@import '@braccato/core/styles/lyrics.css';\n@import '@braccato/core/styles/instrumental.css';",
    resolveDir: root,
    loader: 'css',
  },
  outfile: join(rendererAssets, 'braccato.css'),
  bundle: true,
  minify: false,
  legalComments: 'none',
  logLevel: 'warning',
});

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

const strayStorage = [
  join(root, 'src', 'renderer', 'storage.json'),
  join(root, 'src', 'renderer', 'riff_storage.json'),
  join(root, 'storage.json'),
  join(root, 'riff_storage.json')
];
for (const p of strayStorage) {
  if (existsSync(p)) {
    rmSync(p, { force: true });
  }
}

const defaultsPath = join(root, 'src', 'renderer', 'defaults.json');
if (existsSync(defaultsPath)) {
  const defaults = JSON.parse(readFileSync(defaultsPath, 'utf8'));
  const forbidden = [
    'riff_playlist_folders', 'riff_blocked_artists', 'riff_custom_css',
    'riff_custom_css_backup', 'riff_removed_local_paths', 'riff_sidebar_custom_order',
    'riff_rejected_lyrics', 'riff_lyrics_offsets', 'riff_mobile_themes',
    'riff_solar_hud_pos', 'riff_defaults_hash', 'riff_artist_profile_cache_v1',
    'undefined', 'null'
  ];
  for (const k of forbidden) {
    if (Object.prototype.hasOwnProperty.call(defaults, k)) {
      throw new Error(`Build aborted: defaults.json contains leaked/personal key "${k}"`);
    }
  }
  for (const [k, v] of Object.entries(defaults)) {
    if (typeof v === 'string' && (v.includes('/home/') || v.includes('/Users/') || v.includes('C:\\Users\\') || v.includes('D:\\Users\\'))) {
      throw new Error(`Build aborted: defaults.json key "${k}" contains local filesystem path`);
    }
  }
}
