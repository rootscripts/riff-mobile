import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'dist-mobile');

const run = (cmd, args, opts = {}) =>
  execFileSync(cmd, args, { cwd: root, stdio: 'inherit', ...opts });

const out = (cmd, args) =>
  execFileSync(cmd, args, { cwd: root, encoding: 'utf8' }).trim();

const branch = out('git', ['branch', '--show-current']) || 'main';
console.log(`Triggering private GitHub Actions build on branch "${branch}"...`);
run('gh', ['workflow', 'run', 'build-mobile.yml', '--ref', branch, '-f', 'publish_release=false']);

await new Promise((r) => setTimeout(r, 4000));

const runsJson = out('gh', [
  'run', 'list',
  '--workflow=build-mobile.yml',
  '--branch', branch,
  '--limit', '1',
  '--json', 'databaseId,url',
]);
const [latest] = JSON.parse(runsJson);
if (!latest) throw new Error('Could not find triggered workflow run');

console.log(`Watching run ${latest.databaseId}: ${latest.url}`);
run('gh', ['run', 'watch', String(latest.databaseId), '--exit-status']);

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
run('gh', ['run', 'download', String(latest.databaseId), '--dir', outDir]);
console.log(`Done! Downloaded APK & IPA to ${outDir}`);
