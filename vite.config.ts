import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The game runs on a small private host, so the dev/preview servers need to
// accept the hostname as well as localhost. Vite 6 blocks unknown Host headers
// (DNS-rebinding protection) unless they are listed here.
const allowedHosts = ['localhost', '127.0.0.1'];

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    allowedHosts,
  },
});
