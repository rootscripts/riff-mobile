import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ex = require('./mobile/extract.js');
const { segmentsToAac } = require('./mobile/ts2aac.js');

async function verifyStreamBytes(stream) {
  if (stream.opus && stream.opus.url) {
    const r = await fetch(`${stream.opus.url}&range=0-${Math.min(stream.opus.size, 65536) - 1}`, { headers: stream.headers });
    const buf = new Uint8Array(await r.arrayBuffer());
    return { status: r.status, bytes: buf.length, codec: 'opus' };
  }
  if (stream.kind === 'hls') {
    const m3u = await (await fetch(stream.url, { headers: stream.headers })).text();
    const lines = m3u.split('\n').map((l) => l.trim());
    const segUrl = lines.find((l) => l && !l.startsWith('#'));
    const full = new URL(segUrl, stream.url).href;
    const r = await fetch(full, { headers: stream.headers });
    const raw = new Uint8Array(await r.arrayBuffer());
    const converted = !stream.container || stream.container === 'aac' ? segmentsToAac([raw]) : raw;
    return { status: r.status, bytes: converted.length, codec: stream.ext };
  }
  const r = await fetch(stream.url, { headers: { ...(stream.headers || {}), Range: 'bytes=0-65535' } });
  const buf = new Uint8Array(await r.arrayBuffer());
  return { status: r.status, bytes: buf.length, codec: stream.ext };
}

let failed = 0;

async function runCheck(label, fn) {
  try {
    const result = await fn();
    console.log(`PASS ${label}:`, JSON.stringify(result));
  } catch (e) {
    failed++;
    console.error(`FAIL ${label}:`, e && e.message ? e.message : e);
  }
}

await runCheck('ytMusicSearch', async () => {
  const hits = await ex.ytMusicSearch('Rick Astley Never Gonna Give You Up', 3);
  if (!hits.length) throw new Error('empty results');
  return { count: hits.length, first: hits[0].title, id: hits[0].id };
});

await runCheck('youtubeResolveAndFetch', async () => {
  const stream = await ex.resolveAudio('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  const check = await verifyStreamBytes(stream);
  if (check.bytes <= 0 || check.status >= 400) throw new Error(`bad audio chunk (${check.status}, ${check.bytes}B)`);
  return { kind: stream.kind || 'direct', ext: stream.ext, hasOpus: !!stream.opus, artist: stream.artist, title: stream.title, duration: stream.duration, ...check };
});

await runCheck('soundcloudSearchAndFetch', async () => {
  const hits = await ex.soundcloudSearch('lofi hip hop', 3);
  if (!hits.length) throw new Error('empty SoundCloud results');
  const stream = await ex.resolveAudio(hits[0].webpage_url);
  const check = await verifyStreamBytes(stream);
  if (check.bytes <= 0 || check.status >= 400) throw new Error(`bad audio chunk (${check.status}, ${check.bytes}B)`);
  return { kind: stream.kind || 'direct', ext: stream.ext, artist: stream.artist, title: stream.title, duration: stream.duration, ...check };
});

if (failed > 0) process.exit(1);
