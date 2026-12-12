# sqlite-lab

Hands-on labs for learning SQLite and database concepts. Each lab is a Markdown lesson you work through by typing the SQL yourself, in the browser (the official SQLite WebAssembly shell, built from the SQLite source) or in a local `sqlite3`. Nothing to sign up for and no containers to run.

The labs cover tables, types and constraints, querying, indexes and query plans, and foreign keys and transactions. Each one says which SQLite version it was tested on.

## Run it locally

You need [mise](https://mise.jdx.dev) (it installs Node.js and the check tools pinned in `mise.toml`). Building the SQLite shell also needs Emscripten, wabt and GNU Make; see [AGENTS.md](AGENTS.md).

```bash
just install   # tools, dependencies and git hooks
just fiddle    # build the SQLite shell once
just dev       # serve the site on http://127.0.0.1:4420
just dev-stop      # stop the local development server
```

`just` lists every recipe. `just check` runs what CI runs.

## Layout

| Path                      | What is there                                                     |
| ------------------------- | ----------------------------------------------------------------- |
| `web/`                    | The Astro site and the lessons (`web/src/content/lessons/`)       |
| `scripts/build-fiddle.sh` | Builds the SQLite shell from a release tag                        |
| `infra/`                  | The Pulumi program that hosts the site on AWS (S3 and CloudFront) |

## License

[MIT](LICENSE). SQLite is in the public domain.
