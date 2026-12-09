import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://sqlite-lab.ninegene.com',
  output: 'static',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  // Prism marks tokens with CSS classes. Shiki would write inline style attributes,
  // which the site's CSP forbids.
  markdown: { syntaxHighlight: 'prism' },
  vite: {
    // Never inline scripts into pages: the site's Content-Security-Policy will
    // allow only script-src 'self' plus 'wasm-unsafe-eval' for the shell.
    build: { assetsInlineLimit: 0 },
  },
});
