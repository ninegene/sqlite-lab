// Copies the built SQLite fiddle (scripts/build-fiddle.sh) into public/shell/
// so the site serves it at /shell/. The copy is not committed.
//
// Fiddle's index.html carries one inline <style> block. The site's
// Content-Security-Policy has no 'unsafe-inline' for styles, so the block moves
// into fiddle.css and the page links to it.
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../../build/fiddle/', import.meta.url));
const target = fileURLToPath(new URL('../public/shell/', import.meta.url));

if (!existsSync(`${source}fiddle-module.wasm`)) {
  console.error(
    `Fiddle is not built: ${source}fiddle-module.wasm is missing.\n` +
      'Build it first with: scripts/build-fiddle.sh',
  );
  process.exit(1);
}
rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
cpSync(source, target, { recursive: true });

const page = `${target}index.html`;
// The build leaves its files read-only.
chmodSync(page, 0o644);
const html = readFileSync(page, 'utf8');
const styles = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)];
if (styles.length !== 1) {
  console.error(
    `Expected one inline <style> in fiddle's index.html, found ${styles.length}.`,
  );
  process.exit(1);
}
writeFileSync(`${target}fiddle.css`, styles[0][1].trim() + '\n');
writeFileSync(
  page,
  html.replace(styles[0][0], '<link rel="stylesheet" href="fiddle.css" />'),
);
console.log(`Copied fiddle to ${target}`);
