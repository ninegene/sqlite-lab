# Hosting infrastructure

sqlite-lab.ninegene.com is the static Astro site (`web/dist/`) in a private S3 bucket behind CloudFront. The Pulumi program in `pulumi/` creates everything specific to this site. It follows [ninegene/shell-explain](https://github.com/ninegene/shell-explain) (`infra/`) and [ninegene/ninegene.com](https://github.com/ninegene/ninegene.com) (`infra/`), which own the shared parts.

**Status: applied on 2026-12-06** (stack `prod`, 22 resources, account `ninegene`). The site serves content only after the first run of the deploy workflow (see "Deploying").

| Piece | Where it comes from |
| --- | --- |
| Pulumi state bucket, KMS secrets key, GitHub OIDC provider | Created once by ninegene.com's `infra/bootstrap/bootstrap.sh`. Shared, not managed here. |
| Route 53 zone `ninegene.com` | Owned and protected by the ninegene.com stack. This program only looks it up and adds records. |
| ACM certificate (`us-east-1`), validation record | This program |
| Site bucket `sqlite-lab-site`, CloudFront distribution, function, two security-header policies | This program |
| Alias records `A` and `AAAA` for `sqlite-lab.ninegene.com` | This program |
| IAM role `sqlite-lab-deploy` (GitHub OIDC, `production` environment only) | This program |

The AWS account is the `ninegene` project account (see your global agent rules for its ID). Regional resources go in `us-east-2`; only global services and the CloudFront certificate use `us-east-1`. Sign in with `aws login --profile ninegene`.

Never commit the AWS account ID, keys or `.env` files. The account ID is a GitHub environment secret.

## Security headers: two policies

- **Lesson pages (default behavior):** `script-src 'self'`, `style-src 'self'`, `frame-ancestors 'none'`, `X-Frame-Options: DENY`.
- **The SQLite shell (`/shell/*`):** the same, plus `'wasm-unsafe-eval'` in `script-src` (WebAssembly needs it; it cannot run JavaScript from strings), and `frame-ancestors 'self'` with `X-Frame-Options: SAMEORIGIN`, because the lesson pages embed `/shell/` in an iframe.

Neither policy allows `'unsafe-inline'`. Fiddle's `index.html` has one inline `<style>` block, so `web/scripts/copy-fiddle.mjs` moves it into `fiddle.css`, and `web/scripts/check-csp.mjs` (run in CI after the build) fails if any built page has an inline script, `<style>` block, `style` attribute or `on*` handler.

The policies were tried in a browser against the built site (a local server sending the same headers): the shell loaded, styled, and ran SQL inside the lesson page's iframe with no policy violations. This is not a substitute for checking the live headers after the first deploy.

## Check before any change

```bash
export AWS_PROFILE=ninegene
aws sts get-caller-identity --query Account --output text
```

The account ID must match the `ninegene` project account in your global agent rules. Stop if it does not.

## First setup

Each step that writes to AWS needs a deliberate go-ahead. `pulumi stack init` writes to the shared state bucket, so it counts.

```bash
npm ci --prefix infra/pulumi
cd infra/pulumi
pulumi stack init prod --secrets-provider "awskms://alias/ninegene-pulumi?region=us-east-2"
pulumi config set region us-east-2
pulumi config set githubSubjectPrefix "$(gh api repos/ninegene/sqlite-lab/actions/oidc/customization/sub --jq .sub_claim_prefix)"
pulumi preview
```

The deploy role's trust policy must match the repository's OIDC `sub` claim exactly, hence the `githubSubjectPrefix` call (it holds numeric repository IDs, not secrets). Read the preview: it must only create resources, and must change nothing in the ninegene.com or shell-explain stacks. Then `pulumi up`. Certificate validation takes a few minutes. Commit the generated `Pulumi.prod.yaml` (it holds the encrypted stack key, no secrets).

## Deploying

`.github/workflows/deploy.yml` runs after `ci` succeeds on a push to `main`, and by hand for any ref (an earlier commit rolls back). It rebuilds the fiddle and the site, syncs to S3 in passes (hashed files immutable, `.wasm` with an explicit `application/wasm` type, HTML last), invalidates CloudFront and checks the live status codes, the wasm content type and both CSPs. It signs in as `sqlite-lab-deploy` through OIDC.

It needs the GitHub `production` environment, with the variables `SITE_URL`, `SITE_BUCKET` (stack output `siteBucket`), `CLOUDFRONT_DISTRIBUTION_ID` (stack output `distributionId`), optional `AWS_REGION`, and the secret `AWS_ACCOUNT_ID`. Set the environment's deployment branches to `main` only (Settings > Environments > production > Deployment branches and tags), because a manual run uses the workflow file of the branch it starts on; add required reviewers if more people get write access.

## Local checks

```bash
npm run typecheck --prefix infra/pulumi
npm test --prefix infra/pulumi
```
