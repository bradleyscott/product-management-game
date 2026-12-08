import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const assetsDir = join(process.cwd(), 'dist', 'assets');
const budgets = {
  // React 19 and three r187 together put the main chunk at about 913 KiB raw
  // and 244 KiB gzip. Keep a small margin while the app remains a single chunk.
  js: { raw: 950 * 1024, gzip: 260 * 1024 },
  css: { raw: 120 * 1024, gzip: 25 * 1024 },
};

let files;
try {
  files = readdirSync(assetsDir).filter(
    (file) => file.endsWith('.js') || file.endsWith('.css'),
  );
} catch {
  console.error('Bundle check failed: run `npm run build` first.');
  process.exit(1);
}

if (files.length === 0) {
  console.error('Bundle check failed: no JS/CSS assets found in dist/assets.');
  process.exit(1);
}

let failed = false;
for (const file of files.sort()) {
  const kind = file.endsWith('.js') ? 'js' : 'css';
  const buffer = readFileSync(join(assetsDir, file));
  const gzip = gzipSync(buffer).length;
  const limit = budgets[kind];
  const ok = buffer.length <= limit.raw && gzip <= limit.gzip;
  console.log(
    `${ok ? 'ok  ' : 'FAIL'} ${file.padEnd(42)} ` +
      `${(buffer.length / 1024).toFixed(1)} KiB raw, ` +
      `${(gzip / 1024).toFixed(1)} KiB gzip ` +
      `(budget ${(limit.raw / 1024).toFixed(0)} / ${(limit.gzip / 1024).toFixed(0)})`,
  );
  if (!ok) failed = true;
}

if (failed) {
  console.error('Bundle budget exceeded.');
  process.exit(1);
}
console.log('Bundle budgets passed.');
