// Copies the built SQLite fiddle (scripts/build-fiddle.sh) into public/shell/
// so the site serves it at /shell/. The copy is not committed.
//
// Fiddle's index.html carries one inline <style> block. The site's
// Content-Security-Policy has no 'unsafe-inline' for styles, so the block moves
// into fiddle.css and the page links to it.
import {
  chmodSync,
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { fileURLToPath } from 'node:url';

const extras = fileURLToPath(new URL('./fiddle-extras/', import.meta.url));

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
// A drag handle between the input and output panels. The script and its styles are
// separate files because the page's policy allows no inline code.
const splitterCss = readFileSync(`${extras}splitter.css`, 'utf8');
writeFileSync(`${target}fiddle.css`, styles[0][1].trim() + '\n' + splitterCss);
copyFileSync(`${extras}splitter.js`, `${target}splitter.js`);

const handle =
  '<div id="splitter" role="separator" aria-label="Resize the input and output panels" ' +
  'aria-valuemin="10" aria-valuemax="90" aria-valuenow="33" tabindex="0"></div>\n        ';
const outputZone = "<fieldset class='zone-wrapper output'>";
if (html.split(outputZone).length !== 2 || !html.includes('</body>')) {
  console.error(
    "Fiddle's index.html no longer has the markup the splitter needs.",
  );
  process.exit(1);
}
writeFileSync(
  page,
  html
    .replace(styles[0][0], '<link rel="stylesheet" href="fiddle.css" />')
    .replace(outputZone, handle + outputZone)
    .replace('</body>', '<script src="splitter.js" defer></script>\n</body>'),
);

// Fiddle shows its input and output panels side by side by default. Stacked reads
// better beside a lesson, so the default is off. A learner who ticks the
// "Side-by-side" box keeps that choice (fiddle stores it in localStorage).
const script = `${target}fiddle.js`;
chmodSync(script, 0o644);
const js = readFileSync(script, 'utf8');
const sideBySideDefault = 'sideBySide: true,';
if (js.split(sideBySideDefault).length !== 2) {
  console.error("Fiddle's fiddle.js no longer has the sideBySide default.");
  process.exit(1);
}
writeFileSync(script, js.replace(sideBySideDefault, 'sideBySide: false,'));
console.log(`Copied fiddle to ${target}`);
