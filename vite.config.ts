import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { defineConfig, mergeConfig, type UserConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite blocks unknown Host headers (DNS-rebinding protection). Machine-specific
// hostnames belong in the gitignored vite.config.local.mjs, never in git.
const localConfigPath = resolve(process.cwd(), 'vite.config.local.mjs');
const defaultHosts = ['localhost', '127.0.0.1'];

async function loadLocalConfig(): Promise<UserConfig> {
  if (!existsSync(localConfigPath)) return {};
  const local = await import(pathToFileURL(localConfigPath).href);
  return local.default ?? {};
}

export default defineConfig(async () => {
  const base: UserConfig = {
    base: './',
    plugins: [react()],
    server: {
      host: '0.0.0.0',
      port: 5173,
      allowedHosts: defaultHosts,
    },
    preview: {
      host: '0.0.0.0',
      port: 4173,
      allowedHosts: defaultHosts,
    },
  };

  const local = await loadLocalConfig();
  return mergeConfig(base, local);
});
