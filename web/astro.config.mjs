import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://sqlite-lab.ninegene.com',
  output: 'static',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  // Prism marks tokens with CSS classes. Shiki would write inline style attributes,
  // which the site's CSP forbids.
  markdown: { syntaxHighlight: 'prism' },
  // Dev and preview port, unique per repo so dev servers from different repos can run
  // together (workspace port registry: ninegene/.github AGENTS-base.md, "Local dev ports").
  server: { host: '127.0.0.1', port: 4420 },
  vite: {
    server: { strictPort: true },
    // Never inline scripts into pages: the site's Content-Security-Policy will
    // allow only script-src 'self' plus 'wasm-unsafe-eval' for the shell.
    build: { assetsInlineLimit: 0 },
  },
});
