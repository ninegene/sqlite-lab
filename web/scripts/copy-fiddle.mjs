// Copies the built SQLite fiddle (scripts/build-fiddle.sh) into public/shell/
// so the site serves it at /shell/. The copy is not committed.
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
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
console.log(`Copied fiddle to ${target}`);
