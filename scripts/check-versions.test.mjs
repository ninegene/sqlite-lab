// Run from the repository root: node --test scripts/check-versions.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  TOOLS,
  compare,
  emsdkPins,
  majorOf,
  miseTool,
  newestLts,
  report,
  sqliteTag,
  sqliteVersion,
} from "./check-versions.mjs";

const toolVersions = {
  pulumi: "3.279.0",
  just: "1.59.0",
  lefthook: "2.3.1",
  gitleaks: "8.30.1",
  shellcheck: "0.12.0",
  shfmt: "3.15.0",
  actionlint: "1.7.12",
};
const latest = {
  node: { version: "v26.14.0", codename: "Lithium" },
  sqlite: "3.54.1",
  emscripten: "7.0.3",
  tools: Object.fromEntries(
    Object.entries(toolVersions).map(([key, value]) => [key, `v${value}`]),
  ),
};
const mise = (overrides = {}) =>
  '[tools]\nnode = "26"\n' +
  Object.entries({ ...toolVersions, ...overrides })
    .map(([key, value]) => `${key} = "${value}"\n`)
    .join("");
const workflow = (version) =>
  `- uses: mymindstorm/setup-emsdk@abc # v16\n  with:\n    version: ${version}\n`;
const files = (over = {}) => ({
  mise: mise(),
  infra: {
    engines: { node: ">=26 <27" },
    devDependencies: { "@types/node": "^26.6.11" },
  },
  web: { devDependencies: { "@types/node": "26.6.11" } },
  buildScript: 'readonly DEFAULT_TAG="version-3.54.1"\n',
  workflows: { ci: workflow("7.0.3"), deploy: workflow("7.0.3") },
  ...over,
});

test("majorOf reads the first number of a version or range", () => {
  assert.equal(majorOf("24"), 24);
  assert.equal(majorOf(">=24 <25"), 24);
  assert.equal(majorOf("^26.6.6"), 26);
  assert.equal(majorOf(undefined), null);
});

test("miseTool reads a quoted tool version and ignores a missing one", () => {
  assert.equal(miseTool('[tools]\njust = "1.59.0"\n', "just"), "1.59.0");
  assert.equal(miseTool("[tools]\n", "just"), null);
});

test("newestLts skips newer releases that are not LTS", () => {
  const index = [
    { version: "v27.0.0", lts: false },
    { version: "v26.14.0", lts: "Lithium" },
  ];
  assert.deepEqual(newestLts(index), {
    version: "v26.14.0",
    codename: "Lithium",
  });
});

test("sqliteVersion reads the first PRODUCT row of the download page", () => {
  const html =
    "<!--\nPRODUCT,VERSION,URL\nPRODUCT,3.54.1,2026/a.zip,1,x\nPRODUCT,3.54.0,2026/b.zip,1,x\n-->";
  assert.equal(sqliteVersion(html), "3.54.1");
  assert.throws(() => sqliteVersion("<html></html>"));
});

test("sqliteTag and emsdkPins read the pinned versions", () => {
  assert.equal(sqliteTag('readonly DEFAULT_TAG="version-3.54.1"\n'), "3.54.1");
  assert.equal(sqliteTag("nothing here"), null);
  assert.deepEqual(emsdkPins(workflow("7.0.1")), ["7.0.1"]);
  assert.deepEqual(emsdkPins("no emsdk here"), []);
});

test("everything current gives no behind rows", () => {
  const rows = compare(files(), latest);
  assert.equal(rows.length, 4 + TOOLS.length + 1 + 2);
  assert.ok(
    rows.every((row) => row.ok),
    JSON.stringify(rows.filter((r) => !r.ok)),
  );
  assert.match(report(rows, "2026-12-07"), /All checked versions are current/);
});

test("an old Node major, tool, SQLite tag and Emscripten pin are reported as behind", () => {
  const rows = compare(
    files({
      mise: mise({ just: "1.58.0" }).replace('node = "26"', 'node = "24"'),
      buildScript: 'readonly DEFAULT_TAG="version-3.53.0"\n',
      workflows: { ci: workflow("7.0.1"), deploy: workflow("7.0.3") },
    }),
    latest,
  );
  const behind = rows
    .filter((row) => !row.ok)
    .map((row) => `${row.item} ${row.where}`);
  assert.deepEqual(behind, [
    "Node.js mise.toml",
    "just mise.toml",
    "SQLite scripts/build-fiddle.sh (DEFAULT_TAG)",
    "Emscripten ci",
  ]);
  assert.match(report(rows, "2026-12-07"), /labs need checking again/);
});

test("a missing pin is reported, not skipped", () => {
  const rows = compare(
    files({ mise: '[tools]\nnode = "26"\n', workflows: { ci: "nothing" } }),
    latest,
  );
  const missing = rows.filter((row) => row.current === "(missing)");
  assert.ok(missing.length >= TOOLS.length + 1);
  assert.ok(missing.every((row) => !row.ok));
});
