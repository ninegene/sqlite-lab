# Task runner for this repo (https://just.systems). Run `just` with no arguments to list every
# recipe. Recipes wrap the repo's own commands, so those still work without `just`, and they run
# from the repo root.
#
# Deliberately NOT here: anything that changes live systems (deploys, `pulumi up`, DNS). The
# site is deployed only by .github/workflows/deploy.yml; infrastructure is applied by hand
# (infra/README.md).

set quiet

# Show this help (the default when you type `just`). Runs nothing else.
[private]
default:
    echo "$(basename "$PWD"): common tasks"
    echo
    echo "Usage: just <recipe> [args]"
    echo "       just --show <recipe>   Show what a recipe runs"
    echo
    just --list --unsorted --list-heading '' --list-prefix '  '

# ---------------------------------------------------------------- Setup

# Install the pinned tools (mise), the site and infra dependencies, and the git hooks. Safe to re-run.
[group('setup')]
install:
    mise install
    npm ci --prefix web
    npm ci --prefix infra/pulumi
    lefthook install

# Build the SQLite shell from source into build/fiddle (needs Emscripten, wabt and GNU Make; see AGENTS.md).
[group('setup')]
fiddle:
    scripts/build-fiddle.sh --out build/fiddle

# ---------------------------------------------------------------- Develop

# Serve the site on 127.0.0.1 (copies the built shell in first; run `just fiddle` once before).
[group('develop')]
dev:
    npm run dev --prefix web

# Stop the local development server.
[group('develop')]
dev-stop:
    npm run dev:stop --prefix web

# ---------------------------------------------------------------- Quality

# Run everything CI runs, in CI's order.
[group('quality')]
check: lint site infra secrets

# Run the hook checks (formatting, ShellCheck, actionlint) on every file, without changing anything.
[group('quality')]
lint:
    lefthook run pre-commit --all-files

# Format check, type check, production build and the CSP check of the site.
[group('quality')]
site:
    npm run format:check --prefix web
    npm run check --prefix web
    npm run build --prefix web
    npm run check:csp --prefix web

# Type-check and test the Pulumi program. Never runs `pulumi up`.
[group('quality')]
infra:
    npm run typecheck --prefix infra/pulumi
    npm test --prefix infra/pulumi

# Compare the pinned tools, Node.js, SQLite and Emscripten with their newest releases (needs network; exit 1 means something is behind).
[group('quality')]
versions:
    node scripts/check-versions.mjs

# Scan the working tree and the git history for secrets with gitleaks.
[group('quality')]
secrets:
    gitleaks dir --redact --no-banner
    gitleaks git --redact --no-banner
