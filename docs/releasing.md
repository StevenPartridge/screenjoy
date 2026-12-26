# Screenjoy release procedure

Screenjoy publishes one shared runtime and eleven scenes. One protected
GitHub environment approval authorizes both npm publication and the gallery
rollout. The production job uses short-lived npm OIDC credentials.
[CI](../.github/workflows/ci.yml) only checks builds. The separate
[release workflow](../.github/workflows/release.yml) runs by manual dispatch
and defaults to a rehearsal. No push or tag automatically publishes anything.

## Deploy just the gallery

Use [Screenjoy gallery](../.github/workflows/gallery.yml) for a site update
without a package release. Follow the same checks, reviewed export, public
PR, merge identity and main CI procedure below. Skip npm version availability
and publisher setup for this workflow. Package versions stay fixed. After
main CI passes, tag the reviewed commit with the workspace version and a
new gallery sequence, for example `v0.3.0-gallery.1`. Never reuse a tag.
Rehearse on main, compare the production manifest and files against the
rehearsal, then review the protected deployment. This job has read-only
GitHub permissions, no OIDC grant, and an artifact containing only the site
and manifest. Verify the version and commit in `/release.txt` after rollout.

When archiving a new release, pin each published package and its runtime
as `archive-<name>-<version>` npm aliases in devDependencies. Compare lockfile
integrities with the original release manifest. Add the scenes to
`app/release-catalog.json` in chronological order. Review controls and the
default player in `app/releases.ts`. Run the static tests and check the
downloads, scoped saves, direct links and OBS routes for every version.

## Prepare the candidate

1. Work from a clean checkout with the Node version in `.node-version` and
   npm 11.17.0. Keep the root version, all package versions, exact runtime
   pins, lockfile and installation examples aligned. Update the changelog.
   Runtime 0.1.0 lacks `normalizeSpeed`, which ten scenes now import.
2. Review license and asset rights, public identity, npm scope and repository
   metadata. Use `release.config.example.json` as the template for ignored
   `release.config.json`. Record only actual owner confirmations. Keep any
   credentials and private release records out of the public tree.
3. Run the following from the repository root.

```sh
npm ci
npm audit
npm audit --omit=dev --workspaces --include-workspace-root=false
npm run lint
npm test
npm run typecheck
npm run test:consumer -- --skip-build
npm run site:build
npm run site:check
npm run cloudflare:check
npm run release:export
npm run release:check -- --registry
```

The default release check is offline. The registry option also reads public
npm metadata for version conflicts. A successful result does not establish
write access. All twelve packages, including Night Train Poker, must already exist.
Provision any new package separately before adding it to this workflow.

4. Review the 12 tarballs and integrities listed in
   `outputs/release/consumer-report.json`. The consumer installs packed files,
   verifies the shared runtime, and tests imports, types, bundling and assets.
   Test the gallery and all eleven browser sources, including mobile sizing,
   keyboard access, reduced motion, WebGL fallback, save/resume, rating export
   and clearing data in a disposable profile. Check `/licenses.txt`.
5. Inspect the sanitized snapshot identified by `outputs/release/source-export.json`.
   Only the snapshot contents belong in the public repository. Never push
   private development history to the public repository. Keep reports local
   because they contain local paths.
   Review the diff against public main in a separate clone. Preserve unrelated
   upstream work. Set `git config --local user.email` in the public clone to
   the GitHub no-reply address shown in [email settings](https://github.com/settings/emails).
   Check both author and committer locally with `git log --format='%h %ae %ce' origin/main..HEAD`
   before pushing. Rebuild and verify that exact public source before approving
   public artifacts.

The exporter checks eligible paths against the Git index. Review new files
before tracking them and resolve any unexpected missing or untracked files.
The export replaces the private hosting configuration with a blank placeholder.
To check an extracted snapshot without Git, retain the original trusted report
outside that directory and run
`npm run release:export -- --inventory /path/to/original/source-export.json`.
This compares paths and file hashes against the reviewed export. Keep both
reports private.

## GitHub Actions owner setup

Set these controls on the **public** `StevenPartridge/screenjoy` repository.
Keep private development history separate from public releases. Avoid putting
credentials in chat, source, artifacts, repository-wide secrets or pull request
jobs.

### GitHub

- The person merging the PR must enable [Keep my email addresses private](https://docs.github.com/en/account-and-profile/how-tos/email-preferences/setting-your-commit-email-address)
  under **Settings → Emails**. This is an account-wide setting. The public
  clone's Git configuration cannot control GitHub's merge identity. Enable
  **Block command line pushes that expose my email** for additional protection.
- Protect `main` with required reviews and the CI `verify` check. Require
  review for workflows, release scripts and lockfile changes. Restrict release
  tag creation to maintainers and block updates and deletion of `v*` tags.
  Select GitHub Actions as the check source once a recent run makes it
  available. Confirm the source on the active branch ruleset before tagging.
- Keep **Settings → Environments → cloudflare-production** protected with a
  required reviewer, administrator bypass disabled, and exactly one selected
  branch rule for `main`. No tag rule is needed. Enable prevention of self-review
  when another reviewer is available. This one environment covers both npm and
  Cloudflare. The old `npm-production` environment is unused.
- Keep default workflow permissions read-only. Allow pinned GitHub-owned
  actions and GitHub-hosted Ubuntu runners with Docker. Only the production
  job requests OIDC. The build and live verification have no write permissions.
  The workflow checks successful main push CI, the protected branch, the
  lightweight tag and environment policy before writes.

### npm

1. Confirm scope access and owner MFA. For every package in the
   [release list](../release.config.example.json), open **Settings → Trusted
   Publisher → GitHub Actions**. Edit the existing connection when possible.
2. Set owner `StevenPartridge`, repository `screenjoy`, filename `release.yml`
   and environment `cloudflare-production`. Enable **Allow npm publish**.
   Leave dist-tag management disabled. No npm token belongs in GitHub.
3. A new trusted connection must publish successfully within **two days**
   to validate. Verify its status after the first release. Recreate an
   expired connection before the next attempt. See
   [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/).

### Cloudflare

Keep the existing `screenjoy` Worker and `screenjoy.didish.art` custom domain.
Set secret `CLOUDFLARE_API_TOKEN` and variable `CLOUDFLARE_ACCOUNT_ID` only
in **cloudflare-production**. Use a Worker Editor token restricted to that
account and Worker. Check expiration and keep Workers Builds and other
automatic production triggers off. Routine releases never deploy triggers or
change DNS. See [Cloudflare deployment](cloudflare-deployment.md).

## Run an approved release

1. Once authorized, confirm the merging account uses GitHub no-reply and
   merge the sanitized source. Verify the merge author and committer locally
   after fetching main. Expect a GitHub no-reply author and a no-reply or
   GitHub web committer. Stop on unexpected addresses and keep them out of
   public logs. Wait for CI on main and create the matching lightweight tag
   on that commit. Keep main fixed.
   In **Actions → Screenjoy release → Run workflow** choose **main** and
   enter that tag. Leave the release checkbox off for rehearsal. The build
   tests packages, checks npm version availability, dry-runs the static
   upload and saves a review artifact. Rehearsal cannot publish or deploy.
   It installs the reviewed tarballs in the same isolated container and
   runs the same consumer tests used after publication.
2. For production, dispatch again with release enabled. Verify the new
   run's SHA, tag, manifest SHA-256 from the job summary, package integrities
   and site contents against the reviewed rehearsal. Retain the artifact
   before its 30-day expiry. It contains `manifest.json`, `npm/` and `site/`.
3. Select **Review deployments → cloudflare-production** once. This grants
   immediate publication authority for all twelve packages and deployment
   authority for the gallery. No npm passkey is needed during a routine run.
4. The job rechecks policy, verifies every file, checks the full package
   list for collisions and directly publishes the runtime tarball. It waits
   for the version endpoint, both npm index formats and a successful download
   with the reviewed SHA-512 digest. It installs and tests the runtime before
   publishing the scenes, then checks all twelve downloads. The full clean consumer
   test checks the registry versions, integrities, types, SSR, bundling and
   shared runtime. Install tests run in disposable containers with read-only
   inputs and no release credentials.
5. After those tests pass, the job checks the refs and artifact again.
   Cloudflare credentials are available only to the rollout step. Record
   the previous and new Worker IDs from the job summary. The separate live
   job verifies content, cache policy, routes, licenses and the 404 response.

## Recovery

- If tooling needs correction **before any package is published**, cancel
  the pending run. Leave the original tag in place. Review the tooling
  change through a new PR and wait for main CI. Create a new protected
  tag such as `v0.5.0+build.1` on that commit. Repeat the rehearsal and
  compare every package with the original candidate. The suffix identifies
  the build only. The npm version stays `0.5.0`. Use the new tag for both
  dispatches. For partial publication follow the retry procedure below.
- Each install phase retries pending downloads every 15 seconds with a shared
  12-minute wait budget. An install-time 404 for the exact release tarball also
  returns to the download check. These retries stay in the approved job and
  never repeat a publish. If the wait expires, check the named packages before
  retrying the job.
- Stop on any conflicting npm version or unexpected integrity. Never
  overwrite a published version. If needed, deprecate the bad release and
  prepare a corrected version.
- After a partial failure, inspect npm and the original run artifact.
  Use **Re-run failed jobs** on that run. Approve the protected job again
  if prompted. An exact published version is skipped only after verifying
  its registry metadata, integrity and latest tag. Missing versions must pass
  the original availability checks. Runtime and consumer tests run again.
  Do not dispatch a fresh release to recover partial writes.
- If a Cloudflare step fails, inspect the active Worker version and live
  marker before retrying. A re-run of the production job can upload a new
  version. Retry a failed live job independently. To restore the gallery,
  use the previous version IDs in the job summary and verify the live site.
  If main or the tag changes, stop and investigate.
