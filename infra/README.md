# Hosting infrastructure

sqlite-lab.ninegene.com is the static Astro site (`web/dist/`) in a private S3 bucket behind CloudFront. The Pulumi program in `pulumi/` creates everything specific to this site. It follows [ninegene/shell-explain](https://github.com/ninegene/shell-explain) (`infra/`) and [ninegene/ninegene.com](https://github.com/ninegene/ninegene.com) (`infra/`), which own the shared parts.

**Status: written and type-checked, not applied.** No stack exists yet and nothing has been created in AWS.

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

## Not built yet

- The deploy workflow (`aws s3 sync`, invalidation, live check). When it is written, make it upload `.wasm` files with `Content-Type: application/wasm` explicitly instead of relying on guessed types, and check the live headers.
- The GitHub `production` environment and its variables (`SITE_URL`, `SITE_BUCKET`, `CLOUDFRONT_DISTRIBUTION_ID`, secret `AWS_ACCOUNT_ID`).

## Local checks

```bash
npm run typecheck --prefix infra/pulumi
npm test --prefix infra/pulumi
```
