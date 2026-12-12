# AGENTS.md: sqlite-lab

Private repo for a hands-on SQLite and database-concepts lab, run in the
browser (SQLite WebAssembly) or with the local `sqlite3` CLI. No sign-up and no
remote containers. Planned hosting follows `shell-explain` (Astro static site,
S3, CloudFront, Pulumi), under a ninegene.com subdomain.

Read the workspace `AGENTS.md` first; this file only adds repo specifics.

## Current state

The fiddle build, an Astro site (`web/`), four browser labs and a Pulumi program
(`infra/pulumi`) exist. The Pulumi `prod` stack is applied (22 resources, see
`infra/README.md`) and `.github/workflows/deploy.yml` publishes to
https://sqlite-lab.ninegene.com. The ninegene.com listing does not exist yet: add
it only once the site is public. Every AWS write needs the user's go-ahead.

## Commands

`just` lists the recipes (`justfile`): `just install` sets up tools, dependencies and
hooks, `just check` runs what CI runs. The commands below are what the recipes wrap.
Use `just dev` to start the local site on port 4420 and `just dev-stop` to stop it.
Hooks (`lefthook.yml`) check staged files and commit messages (Conventional
Commits); CI repeats them in the `checks` job. Tool versions are pinned in
`mise.toml`; look them up again before changing them.

- `scripts/build-fiddle.sh`: builds the official SQLite fiddle (32-bit WASM) from
  a release tag into `build/fiddle`. Needs Emscripten, wabt and GNU Make. Run
  `scripts/build-fiddle.sh --help`.
- `npm ci --prefix web`, then `npm run dev|build|check|format:check --prefix web`.
  `dev` and `build` first copy `build/fiddle` into `web/public/shell/` (not
  committed), so run `scripts/build-fiddle.sh` once before them.
- CI: `.github/workflows/ci.yml` builds fiddle on Linux, uploads it as an
  artifact, then checks and builds the site with it.

## Version check

`.github/workflows/version-check.yml` runs monthly (and by hand) and keeps one
"Outdated versions" issue open while something Dependabot can't update is behind:
the tools in `mise.toml`, Node.js against its newest LTS, the SQLite tag in
`scripts/build-fiddle.sh`, and the Emscripten version in `ci.yml` and `deploy.yml`.
`just versions` runs `scripts/check-versions.mjs` locally; its tests run in the
`checks` job. A newer SQLite means re-running every lab in the rebuilt shell and in
a native `sqlite3`, then updating each lab's `testedOn`.

## Resizable panels

Two drag handles, both pointer and keyboard (arrow keys, Home or double-click
resets). On lesson pages `web/src/scripts/split-pane.ts` splits the lab text and
the shell (two-column layout only; the width is saved in `localStorage`). Inside
the shell, `web/scripts/fiddle-extras/` (`splitter.js`, `splitter.css`) is copied
into `/shell/` by `copy-fiddle.mjs`, which also inserts the handle between
fiddle's input and output panels. Scripts are separate files and sizes are set
through the CSSOM, because the CSP forbids inline code and `style` attributes. If
a fiddle upgrade changes its `index.html`, `copy-fiddle.mjs` fails loudly.
`copy-fiddle.mjs` also flips fiddle's `sideBySide` default to off (stacked panels),
failing loudly if `fiddle.js` no longer has that line; a learner's own choice is kept in
`localStorage`.

## Lessons

One Markdown file per lab in `web/src/content/lessons/` (schema in
`web/src/content.config.ts`). Quote YAML values such as `NULL` and dates, or YAML
turns them into non-strings. Every lab starts with the same preamble block
(`.bail off`, `.mode box`, `.headers on`, `.nullvalue NULL`, version check) and
puts each deliberately failing statement in its own code block, because a pasted
block runs on after an error only with `.bail off`.

Before publishing a lab, run its blocks in the real fiddle (open `/shell/`, paste
into the input box, click Run) and in a native `sqlite3` of the same version, and
check that the text matches the output the lab describes. Every lab code block is
tagged `sql`. Highlighting is Prism (`astro.config.mjs`, colours in `global.css`),
not Shiki, on purpose: Prism marks tokens with classes, while Shiki writes inline
`style` attributes, which the CSP forbids.

## Quizzes

Each lab ends with a quiz (`quiz` in the lesson's frontmatter, rendered by
`web/src/pages/lessons/[id].astro`, behaviour in `web/src/scripts/quiz.ts`, styles in
`global.css`). The design follows the `computer-literacy` quizzes: honest feedback,
not passing.

- Three questions, each with one right answer and exactly three wrong ones (the schema
  enforces three). Wrong answers are misconceptions a real learner might hold, close
  to the right answer in length and tone; do not let the correct answer be the longest
  in most questions. Backticks mark code.
- Every question has an explanation of why the right answer is right.
- Options are shuffled on load. A wrong answer is cleared and its options reshuffled,
  and is never marked, so a retry means reading again. Results are a box with an icon
  and a label (colour is never the only cue), announced with `aria-live`.
- Check every claim in a question or explanation in a native `sqlite3`, like the lab
  blocks, and look at the quiz in a browser after a change.

## Progress

Progress is local only: `web/src/scripts/progress.ts` keeps the ids of labs whose quiz
was passed in `localStorage` (`sqlite-lab.progress.v1`). The quiz saves on a pass, and
the home page ("Your progress", `home-progress.ts`) shows the count, a continue link
and a completed mark per lab. Storage may be blocked, so saving reports failure. There
is deliberately no export or import. When every lab is completed the home page shows a trophy and a
"Start over" button, and the last quiz pass says so.

## Conventions

- Lessons use the portable SQLite subset: single-quoted strings, no `LIMIT` on
  `UPDATE`/`DELETE`, no exact page or file sizes, and a "tested on" version line.
- Hosting: `/shell/*` has its own CloudFront headers with `'wasm-unsafe-eval'` in
  `script-src` and `frame-ancestors 'self'`; everything else is stricter. No page
  may need `'unsafe-inline'`: `web/scripts/copy-fiddle.mjs` moves fiddle's inline
  `<style>` into `fiddle.css`, and `npm run check:csp --prefix web` enforces it.
- Do not commit `build/`.
