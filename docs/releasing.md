# Screenjoy release procedure

The 0.2.0 candidate contains ten scenes and one shared runtime. These
instructions prepare a release. Publishing source, staging packages,
approving npm versions and deploying the gallery each require authorization.
[CI](../.github/workflows/ci.yml) only checks builds. The separate
[release workflow](../.github/workflows/release.yml) runs by manual dispatch
and defaults to a rehearsal. No push or tag automatically publishes anything.

## Prepare the candidate

1. Work from a clean checkout with the Node version in `.node-version` and
   npm 11.17.0. Keep the root version, all package versions, exact runtime
   pins, lockfile and installation examples aligned. Update the changelog.
   Runtime 0.1.0 lacks `normalizeSpeed`, which nine scenes now import.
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
write access. Atlas Quest is new to npm for this release. Check the new
package exception in `scripts/release/readiness.mjs` again after its debut.

4. Review the 11 tarballs and integrities listed in
   `outputs/release/consumer-report.json`. The consumer installs packed files,
   verifies the shared runtime, and tests imports, types, bundling and assets.
   Test the gallery and all ten browser sources, including mobile sizing,
   keyboard access, reduced motion, WebGL fallback, save/resume, rating export
   and clearing data in a disposable profile. Check `/licenses.txt`.
5. Inspect the sanitized snapshot identified by `outputs/release/source-export.json`.
   Only the snapshot contents belong in the public repository. Never push the
   private checkout's history or upload the reports, which contain local paths.
   Review the diff against public main in a separate clone. Preserve unrelated
   upstream work and use the chosen public author identity. Rebuild and verify
   that exact public source before approving public artifacts.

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
The private development checkout stays local. Avoid putting credentials in
chat, source, artifacts, repository-wide secrets or pull request jobs.

### GitHub

- Protect `main` with required reviews and the CI `verify` check. Require
  review for workflows, release scripts and lockfile changes. Restrict release
  tag creation to maintainers and block updates and deletion of `v*` tags.
  Select GitHub Actions as the check source once a recent run makes it
  available. Confirm the source on the active branch ruleset before tagging.
- Under **Settings → Environments**, create `npm-production` and
  `cloudflare-production`. For **each**, add a required reviewer, turn off
  administrator bypass and choose **Selected branches and tags**. Add
  exactly one **Branch** rule for `main`. Do not add a tag rule here.
  Dispatch runs from main and checks the tag as data. Enable prevention
  of self-review if another reviewer is available. A sole reviewer must
  be able to approve their own runs.
- Allow the pinned GitHub-owned actions in the workflow and GitHub-hosted
  runners. Keep default workflow permissions read-only. Only the npm stage
  job requests OIDC. The preflight requires a successful GitHub Actions
  `ci.yml` push run for the exact main commit. It checks both environment
  approvals, rejects administrator bypass and requires the exact branch rule.
  See [GitHub environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments).

### npm

1. Confirm scope write access and working two-factor authentication. Wait
   until the workflow is on GitHub and you can complete the first release
   within **two days** before adding publishers. Expired, unvalidated
   configurations must be recreated.
2. For each existing package in [the release list](../release.config.example.json),
   open its npm **Settings → Trusted Publisher → GitHub Actions**.
   Set owner `StevenPartridge`, repository `screenjoy`, filename `release.yml`
   and environment `npm-production`. Allow staging only. Leave direct publish
   and dist-tag management disabled. No GitHub npm token is necessary.
   Once verified, disable unnecessary token publishing and revoke obsolete
   tokens. Keep owner MFA available.
3. **Atlas Quest bootstrap** only applies while npm reports no package.
   Download and verify the candidate from the actual release run when prompted
   below. From the extracted artifact directory, the scope owner can sign in
   interactively with npm 11.17.0 and stage just this first tarball. Run these
   commands only when authorized to stage. After approval and publication,
   add the same trusted publisher for future releases just before its next use.

```sh
npm login --registry=https://registry.npmjs.org/
npm stage publish ./npm/screenjoy-atlas-quest-0.2.0.tgz --ignore-scripts --access=public --registry=https://registry.npmjs.org/
```

See [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) and
[npm staging and MFA](https://docs.npmjs.com/cli/v11/commands/npm-stage/).

### Cloudflare

- Use the existing `screenjoy` Worker and `screenjoy.didish.art` custom domain.
  Create a dedicated API token restricted to the owning account and Worker
  with Worker **Editor** access. An existing unchanged custom domain requires
  no route changes. If the domain must be changed, authorize that separately
  with **Workers Routes Write** scoped to `didish.art`. Avoid global API keys.
- In the GitHub **cloudflare-production** environment only, set secret
  `CLOUDFLARE_API_TOKEN` and variable `CLOUDFLARE_ACCOUNT_ID`. Keep automated
  Workers Builds and other production triggers off. Only the Wrangler upload
  step receives these values. Check token expiry before release.
  See [Worker permissions](https://developers.cloudflare.com/workers/authorization/workers/)
  and [Cloudflare CI authentication](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/).

## Run an approved release

1. Once authorized, merge the sanitized public source and create the reviewed
   tag (for example `v0.2.0`) on the resulting main commit. In **Actions →
   Screenjoy release → Run workflow**, select **main** and enter that tag.
   Leave the release checkbox off for a rehearsal. This builds, tests, checks
   npm version availability and performs Wrangler dry runs. It uploads a
   review artifact to this run only. A rehearsal never stages or deploys.
2. For the actual release, dispatch again with the checkbox on. Keep main
   fixed until completion. The workflow checks the repository, protected ref,
   tag, workspace versions and environments. One release runs at a time.
   Review the **new run's** commit, artifact, public contents and package list
   before approving `npm-production`. Check the SHA-256 of `manifest.json`
   against the job summary. The artifact contains only that manifest, `npm/`
   and `site/`. Retain an approved copy before the 30-day artifact expiry.
3. Approval requests staging of the existing packages with short-lived npm
   OIDC credentials. When staging finishes, follow the Atlas bootstrap above
   if indicated. Compare each staged tarball with its manifest SHA-512
   integrity before approval. Use `npm stage list` and `npm stage download`
   if needed. The base64 digest of a downloaded tarball can be checked with
   `openssl dgst -sha512 -binary FILE.tgz | openssl base64 -A`.
4. Approve **@screenjoy/runtime first** on npm with MFA. Wait for the
   `registry` job to report **Runtime verified** before approving the ten
   scenes. The job checks registry metadata, installs the runtime and tests
   its exports. It then installs all exact public versions together, checks
   integrity, types, one shared runtime, SSR imports and bundling.
5. Approve `cloudflare-production` separately after the registry check. The
   job rechecks the manifest and all file hashes before deploying only the
   verified static files with the lockfile's Wrangler. The independent
   `live` job verifies the version marker, routes, assets, license text and
   404 response. Record the release commit, checksums and live results.

## Recovery

- Each npm approval phase polls for about 20 minutes. If a check times out,
  finish the approvals and use **Re-run failed jobs**. Do not restart the
  entire release. A staging retry verifies the original artifact and skips
  writes. Reconcile outstanding versions on npm manually using those same
  reviewed tarballs. Reject incorrect staged packages. Deprecate incorrect
  public versions and prepare a corrected version.
- On a Cloudflare failure, check the active version before retrying. A failed
  live check can be re-run without uploading again. For a bad release, use
  the Worker's deployment history and the previous version IDs in the
  upload job summary to restore the previous deployment. Verify its routes.
  If a release tag moves or main advances, privileged jobs stop. Investigate
  the discrepancy before starting another release.
