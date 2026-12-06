# AGENTS.md: sqlite-lab

Private repo for a hands-on SQLite and database-concepts lab, run in the
browser (SQLite WebAssembly) or with the local `sqlite3` CLI. No sign-up and no
remote containers. Planned hosting follows `shell-explain` (Astro static site,
S3, CloudFront, Pulumi), under a ninegene.com subdomain.

Read the workspace `AGENTS.md` first; this file only adds repo specifics.

## Current state

Only the fiddle build exists. The site, lessons and infra are not written yet.

## Commands

- `scripts/build-fiddle.sh`: builds the official SQLite fiddle (32-bit WASM) from
  a release tag into `build/fiddle`. Needs Emscripten, wabt and GNU Make. Run
  `scripts/build-fiddle.sh --help`.
- CI: `.github/workflows/build-fiddle.yml` runs it on Linux and uploads the
  result as an artifact.

## Conventions

- Lessons use the portable SQLite subset: single-quoted strings, no `LIMIT` on
  `UPDATE`/`DELETE`, no exact page or file sizes, and a "tested on" version line.
- Hosting needs `'wasm-unsafe-eval'` in `script-src`, and a hash (or
  `'unsafe-inline'`) in `style-src` for fiddle's one inline `<style>`.
- Do not commit `build/`.
