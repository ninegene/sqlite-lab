// Fails when a built page needs 'unsafe-inline' for scripts or styles. The site's
// Content-Security-Policy (infra/pulumi/index.ts) allows neither, so an inline script,
// <style> block, style attribute or on* handler would silently break in production.
// Run after `npm run build`.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));

function* htmlFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = `${dir}${entry.name}`;
    if (entry.isDirectory()) yield* htmlFiles(`${full}/`);
    else if (entry.name.endsWith('.html')) yield full;
  }
}

const rules = [
  ['inline script', /<script(?![^>]*\ssrc=)[^>]*>/gi],
  ['<style> block', /<style[\s>]/gi],
  ['style attribute', /\sstyle\s*=/gi],
  ['inline event handler', /\son[a-z]+\s*=/gi],
];

const problems = [];
let pages = 0;
for (const file of htmlFiles(dist)) {
  pages += 1;
  const html = readFileSync(file, 'utf8');
  for (const [name, pattern] of rules) {
    if (pattern.test(html))
      problems.push(`${file.slice(dist.length)}: ${name}`);
  }
}
if (pages === 0) {
  console.error('No HTML found in dist/. Run npm run build first.');
  process.exit(1);
}
if (problems.length > 0) {
  console.error(`CSP check failed:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`CSP check passed for ${pages} pages.`);
