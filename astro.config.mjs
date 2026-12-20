// @ts-check
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'astro/config';
import { env } from 'node:process';

export default defineConfig({
  // Only used for share previews and canonical links, which are left out without it.
  ...(env.SITE_URL && { site: env.SITE_URL }),
  output: 'static',
  integrations: [react()],
  vite: { plugins: [tailwindcss()] },
  devToolbar: { enabled: false },
  security: {
    csp: {
      // `connect-src 'none'` makes the browser itself enforce that barcode data is never sent.
      directives: [
        "default-src 'none'",
        "connect-src 'none'",
        "img-src 'self' blob: data:",
        "font-src 'self'",
        "manifest-src 'self'",
        "base-uri 'none'",
        "form-action 'none'",
      ],
      // The preview positions its guides with inline custom properties.
      styleDirective: { resources: ["'self'", "'unsafe-inline'"] },
    },
  },
});
