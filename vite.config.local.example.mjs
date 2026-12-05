// Copy this file to vite.config.local.mjs for machine-specific Vite settings.
// The real local file is gitignored, so private hostnames stay off GitHub.
export default {
  server: {
    allowedHosts: ['my-dev-host.example'],
  },
  preview: {
    allowedHosts: ['my-dev-host.example'],
  },
};
