# AGENTS.md: sqlite-lab

Private repo for a hands-on SQLite and database-concepts lab, run in the
browser (SQLite WebAssembly) or with the local `sqlite3` CLI. No sign-up and no
remote containers. Planned hosting follows `shell-explain` (Astro static site,
S3, CloudFront, Pulumi), under a ninegene.com subdomain.

Read the workspace `AGENTS.md` first; this file only adds repo specifics.

## Current state

The fiddle build, an Astro site (`web/`) and four browser labs exist. The Pulumi
infra, deploy workflow and ninegene.com listing do not.

## Commands

- `scripts/build-fiddle.sh`: builds the official SQLite fiddle (32-bit WASM) from
  a release tag into `build/fiddle`. Needs Emscripten, wabt and GNU Make. Run
  `scripts/build-fiddle.sh --help`.
- `npm ci --prefix web`, then `npm run dev|build|check|format:check --prefix web`.
  `dev` and `build` first copy `build/fiddle` into `web/public/shell/` (not
  committed), so run `scripts/build-fiddle.sh` once before them.
- CI: `.github/workflows/ci.yml` builds fiddle on Linux, uploads it as an
  artifact, then checks and builds the site with it.

## Lessons

One Markdown file per lab in `web/src/content/lessons/` (schema in
`web/src/content.config.ts`). Quote YAML values such as `NULL` and dates, or YAML
turns them into non-strings. Every lab starts with the same preamble block
(`.bail off`, `.mode box`, `.headers on`, `.nullvalue NULL`, version check) and
puts each deliberately failing statement in its own code block, because a pasted
block runs on after an error only with `.bail off`.

Before publishing a lab, run its blocks in the real fiddle (open `/shell/`, paste
into the input box, click Run) and in a native `sqlite3` of the same version, and
check that the text matches the output the lab describes. Code highlighting is
off on purpose: Shiki writes inline `style` attributes, which the planned CSP
forbids.

## Conventions

- Lessons use the portable SQLite subset: single-quoted strings, no `LIMIT` on
  `UPDATE`/`DELETE`, no exact page or file sizes, and a "tested on" version line.
- Hosting needs `'wasm-unsafe-eval'` in `script-src`, and a hash (or
  `'unsafe-inline'`) in `style-src` for fiddle's one inline `<style>`.
- Do not commit `build/`.
