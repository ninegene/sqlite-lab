#!/usr/bin/env node
// Checks the versions Dependabot can't update against their newest release:
//   - mise.toml: Node.js (newest LTS), Pulumi and the check tools (latest GitHub release)
//   - the Node.js engines range and @types/node of infra/pulumi, and @types/node of web
//   - the SQLite release that scripts/build-fiddle.sh builds (sqlite.org)
//   - the Emscripten version pinned in the CI and deploy workflows (emsdk)
// npm packages and GitHub Actions are updated by Dependabot.
//
// Prints a Markdown report on stdout. Exit codes: 0 all current, 1 something is
// behind, 2 a lookup failed. Set GITHUB_TOKEN to avoid GitHub API rate limits.
//
// Usage: node scripts/check-versions.mjs
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const NODE_INDEX = "https://nodejs.org/dist/index.json";
const SQLITE_DOWNLOAD = "https://sqlite.org/download.html";
const EMSDK_TAGS =
  "https://raw.githubusercontent.com/emscripten-core/emsdk/main/emscripten-releases-tags.json";

// Tools pinned in mise.toml and the GitHub repository that releases them.
export const TOOLS = [
  { name: "Pulumi CLI", key: "pulumi", repo: "pulumi/pulumi" },
  { name: "just", key: "just", repo: "casey/just" },
  { name: "lefthook", key: "lefthook", repo: "evilmartians/lefthook" },
  { name: "gitleaks", key: "gitleaks", repo: "gitleaks/gitleaks" },
  { name: "ShellCheck", key: "shellcheck", repo: "koalaman/shellcheck" },
  { name: "shfmt", key: "shfmt", repo: "mvdan/sh" },
  { name: "actionlint", key: "actionlint", repo: "rhysd/actionlint" },
];

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const readJson = (path) => JSON.parse(read(path));

// The first whole number in a version or range: "24" -> 24, ">=24 <25" -> 24,
// "^24.19.2" -> 24. Returns null when there is none.
export function majorOf(value) {
  const match = /\d+/.exec(value ?? "");
  return match ? Number(match[0]) : null;
}

// Reads `tool = "value"` from mise.toml.
export function miseTool(toml, tool) {
  const match = new RegExp(`^\\s*${tool}\\s*=\\s*"([^"]+)"`, "m").exec(toml);
  return match ? match[1] : null;
}

// The newest LTS release in nodejs.org/dist/index.json (newest first).
export function newestLts(index) {
  const release = index.find((r) => r.lts);
  if (!release) throw new Error("no LTS release in the Node.js index");
  return { version: release.version, codename: release.lts };
}

// The newest SQLite version on sqlite.org/download.html, from its PRODUCT rows.
export function sqliteVersion(html) {
  const match = /^PRODUCT,(\d+\.\d+\.\d+),/m.exec(html);
  if (!match) throw new Error("no SQLite version on the download page");
  return match[1];
}

// The `version-X.Y.Z` tag that build-fiddle.sh builds by default.
export function sqliteTag(script) {
  const match = /^readonly DEFAULT_TAG="version-([\d.]+)"/m.exec(script);
  return match ? match[1] : null;
}

// Every `version: X` that follows a setup-emsdk step in a workflow file.
export function emsdkPins(workflow) {
  return [
    ...workflow.matchAll(
      /mymindstorm\/setup-emsdk@[^\n]*\n\s*with:\n\s*version:\s*([\d.]+)/g,
    ),
  ].map((match) => match[1]);
}

async function fetchJson(url, headers = {}) {
  const response = await fetch(url, {
    headers: { "user-agent": "sqlite-lab-version-check", ...headers },
  });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}

async function fetchText(url) {
  const response = await fetch(url, {
    headers: { "user-agent": "sqlite-lab-version-check" },
  });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.text();
}

// Builds one row per pinned version. `latest` holds the looked-up versions.
export function compare(files, latest) {
  const ltsMajor = majorOf(latest.node.version);
  const nodeRow = (item, where, current) => ({
    item,
    where,
    current: current ?? "(missing)",
    latest: `${latest.node.version} (LTS ${latest.node.codename})`,
    ok: majorOf(current) === ltsMajor,
  });
  const rows = [
    nodeRow("Node.js", "mise.toml", miseTool(files.mise, "node")),
    nodeRow(
      "Node.js",
      "infra/pulumi/package.json engines",
      files.infra.engines?.node,
    ),
    nodeRow(
      "@types/node",
      "infra/pulumi/package.json",
      files.infra.devDependencies?.["@types/node"],
    ),
    nodeRow(
      "@types/node",
      "web/package.json",
      files.web.devDependencies?.["@types/node"],
    ),
  ];
  for (const tool of TOOLS) {
    const current = miseTool(files.mise, tool.key);
    const newest = (latest.tools[tool.key] ?? "").replace(/^v/, "");
    rows.push({
      item: tool.name,
      where: "mise.toml",
      current: current ?? "(missing)",
      latest: newest || "(lookup failed)",
      ok: current !== null && current === newest,
    });
  }
  const tag = sqliteTag(files.buildScript);
  rows.push({
    item: "SQLite",
    where: "scripts/build-fiddle.sh (DEFAULT_TAG)",
    current: tag ?? "(missing)",
    latest: latest.sqlite,
    ok: tag === latest.sqlite,
  });
  for (const [where, workflow] of Object.entries(files.workflows)) {
    const pins = emsdkPins(workflow);
    for (const pin of pins.length ? pins : [null]) {
      rows.push({
        item: "Emscripten",
        where,
        current: pin ?? "(missing)",
        latest: latest.emscripten,
        ok: pin === latest.emscripten,
      });
    }
  }
  return rows;
}

export function report(rows, date) {
  const behind = rows.filter((row) => !row.ok);
  const lines = [
    behind.length
      ? `${behind.length} pinned version(s) are behind.`
      : "All checked versions are current.",
    "",
    "| Item | File | Pinned | Latest | Status |",
    "| --- | --- | --- | --- | --- |",
    ...rows.map(
      (r) =>
        `| ${r.item} | \`${r.where}\` | \`${r.current}\` | \`${r.latest}\` | ${r.ok ? "current" : "**behind**"} |`,
    ),
    "",
    `Checked ${date} by \`scripts/check-versions.mjs\` against ${NODE_INDEX} (newest LTS), ${SQLITE_DOWNLOAD}, the emsdk release list and the latest GitHub release of each tool. npm packages and GitHub Actions are updated by Dependabot.`,
  ];
  if (rows.some((r) => r.item === "SQLite" && !r.ok)) {
    lines.push(
      "",
      "A newer SQLite means the labs need checking again: run every code block in the rebuilt fiddle and in a native `sqlite3` of that version, then update each lab's `testedOn`.",
    );
  }
  return lines.join("\n");
}

async function main() {
  const files = {
    mise: read("mise.toml"),
    infra: readJson("infra/pulumi/package.json"),
    web: readJson("web/package.json"),
    buildScript: read("scripts/build-fiddle.sh"),
    workflows: {
      ".github/workflows/ci.yml": read(".github/workflows/ci.yml"),
      ".github/workflows/deploy.yml": read(".github/workflows/deploy.yml"),
    },
  };
  const githubHeaders = process.env.GITHUB_TOKEN
    ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` }
    : {};
  let latest;
  try {
    const [index, sqlitePage, emsdk, ...releases] = await Promise.all([
      fetchJson(NODE_INDEX),
      fetchText(SQLITE_DOWNLOAD),
      fetchJson(EMSDK_TAGS),
      ...TOOLS.map((tool) =>
        fetchJson(
          `https://api.github.com/repos/${tool.repo}/releases/latest`,
          githubHeaders,
        ),
      ),
    ]);
    latest = {
      node: newestLts(index),
      sqlite: sqliteVersion(sqlitePage),
      emscripten: emsdk.aliases?.latest,
      tools: Object.fromEntries(
        TOOLS.map((tool, i) => [tool.key, releases[i].tag_name]),
      ),
    };
    if (!latest.emscripten) throw new Error("no latest in the emsdk tag list");
  } catch (error) {
    console.error(`Version lookup failed: ${error.message}`);
    process.exit(2);
  }
  const rows = compare(files, latest);
  console.log(report(rows, new Date().toISOString().slice(0, 10)));
  process.exit(rows.every((row) => row.ok) ? 0 : 1);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await main();
}
