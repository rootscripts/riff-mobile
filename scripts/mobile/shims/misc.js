const os = { homedir: () => '/data', tmpdir: () => '/data/tmp', platform: () => 'android', arch: () => 'arm64', cpus: () => [], EOL: '\n' };

const getURL = () => (typeof URL !== 'undefined' ? URL : globalThis.URL);
const getURLSearchParams = () => (typeof URLSearchParams !== 'undefined' ? URLSearchParams : globalThis.URLSearchParams);

function parse(u, parseQuery) {
  const URLCtor = getURL();
  const x = new URLCtor(u, 'http://127.0.0.1:38472');
  const query = parseQuery ? Object.fromEntries(x.searchParams.entries()) : (x.search ? x.search.slice(1) : '');
  return {
    protocol: x.protocol,
    host: x.host,
    hostname: x.hostname,
    port: x.port,
    pathname: x.pathname,
    search: x.search,
    path: x.pathname + (x.search || ''),
    query,
    href: x.href,
  };
}

class StringDecoder {
  constructor() { this.d = new TextDecoder(); }
  write(c) { return typeof c === 'string' ? c : this.d.decode(c, { stream: true }); }
  end(c) { return c ? this.write(c) : ''; }
}

module.exports = {
  os,
  url: {
    parse,
    get URL() { return getURL(); },
    get URLSearchParams() { return getURLSearchParams(); },
  },
  string_decoder: { StringDecoder }
};

