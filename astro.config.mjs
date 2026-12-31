import cloudflare from '@astrojs/cloudflare';
import { defineConfig, sessionDrivers } from 'astro/config';

export default defineConfig({
  output: 'server',
  adapter: cloudflare({
    imageService: 'passthrough',
    configPath: process.env.CADENCE_WRANGLER_CONFIG || 'wrangler.jsonc',
  }),
  // Keep generated scripts external for the Worker's same-origin CSP.
  vite: { build: { assetsInlineLimit: 0 } },
  // Cloudflare Access owns authentication. Astro does not need a KV namespace.
  session: { driver: sessionDrivers.memory() },
  devToolbar: { enabled: false },
});
