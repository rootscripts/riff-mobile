const path = require('path');

const DATA_DIR = '/data';
const CACHE_DIR = path.join(DATA_DIR, 'tracks');
const CUSTOM_LYRICS_DIR = path.join(DATA_DIR, 'custom-lyrics');
const LYRICS_DIR = path.join(DATA_DIR, 'lyrics');
const THUMBNAILS_DIR = path.join(DATA_DIR, 'thumbnails');
const METADATA_PATH = path.join(DATA_DIR, 'metadata.json');
const LIBRARY_DIR = path.join(DATA_DIR, 'library');
const LIBRARY_PATH = path.join(DATA_DIR, 'library.json');
const DOWNLOADS_DIR = path.join(DATA_DIR, 'Downloads');
const STARTUP_PATH = path.join(DATA_DIR, 'startup.json');
const CONFIG_PATH = path.join(DATA_DIR, 'config.json');
const BIN_DIR = path.join(DATA_DIR, 'bin');

const RIFF_DATA_ENTRIES = [
  'tracks', 'custom-lyrics', 'lyrics', 'thumbnails', 'library', 'bin', 'plugins', 'themes', 'logs', 'i18n',
  'metadata.json', 'library.json', 'startup.json', 'yt-cookies.txt', 'google-oauth.enc', 'spotify-auth.enc',
  '.yt-logged-out', '.rifftutorial',
];

const noop = () => {};
const asyncNoop = async () => {};

module.exports = {
  clearBinaryCache: noop,
  IS_WIN: false,
  DATA_DIR,
  DEFAULT_DATA_DIR: DATA_DIR,
  CONFIG_PATH,
  BIN_DIR,
  CACHE_DIR,
  CUSTOM_LYRICS_DIR,
  LYRICS_DIR,
  THUMBNAILS_DIR,
  METADATA_PATH,
  LIBRARY_DIR,
  LIBRARY_PATH,
  DOWNLOADS_DIR,
  STARTUP_PATH,
  RIFF_DATA_ENTRIES,
  findInPath: () => null,
  resolveBinary: (name) => (name === 'yt-dlp' ? 'yt-dlp' : null),
  ytDlpCommand: (args) => ({ bin: 'yt-dlp', args }),
  jsRuntime: () => ({ spec: 'node', env: {} }),
  cookieJarHasYtLogin: () => false,
  tutorialDone: () => true,
  markTutorialDone: noop,
  readStartupConfig: () => ({}),
  writeStartupConfig: () => true,
  readConfig: () => ({}),
  resolveDataDir: () => DATA_DIR,
  setDataDir: noop,
  resolveDownloadDir: () => DOWNLOADS_DIR,
  defaultDownloadDir: () => DOWNLOADS_DIR,
  setDownloadDir: noop,
  copyDirContents: asyncNoop,
  removeDirContents: asyncNoop,
  copyDataEntries: asyncNoop,
  removeDataEntries: asyncNoop,
};
