import { rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from 'vite';
import { writeSharePages } from './share-pages';

const distDir = join(process.cwd(), 'dist');
const shareDir = join(distDir, 'share');

// Start clean so an old result-page scheme cannot linger in the artifact.
rmSync(shareDir, { recursive: true, force: true });

await build({
  configFile: false,
  logLevel: 'warn',
  publicDir: false,
  build: {
    outDir: shareDir,
    emptyOutDir: false,
    minify: 'esbuild',
    sourcemap: false,
    lib: {
      entry: resolve(process.cwd(), 'src/share-page.ts'),
      formats: ['es'],
      fileName: () => 'share.js',
    },
  },
});

const count = writeSharePages(distDir);
console.log(`Generated ${count} share preview pages in dist/share.`);
