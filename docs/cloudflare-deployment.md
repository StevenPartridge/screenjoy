# Screenjoy on Cloudflare

Production hostname: **[screenjoy.didish.art](https://screenjoy.didish.art)**. The root `wrangler.jsonc` provisions the custom domain. Routine releases leave it in place.

The gallery uses **Workers Static Assets**. Cloudflare serves static HTML, JavaScript and local assets. The deployment has no server-side rendering, database bindings or client-side credentials.

The build reuses the gallery, movable/fullscreen demo windows, and Golf pages. It renders readable HTML at build time, then adds React and the scene components in the browser. The original Vinext preview remains available independently.

## Local preparation

Use the public Screenjoy checkout (or a fresh clone of `StevenPartridge/screenjoy`), Node 24, and the committed lockfile:

```sh
npm ci
npm run build:packages
npm run lint
npm run typecheck
npm run cloudflare:check
npm run cloudflare:dev
```

`cloudflare:check` runs a deployment dry run. Wrangler builds the packages and site, checks the generated pages and assets, and prepares an upload without publishing. `cloudflare:dev` serves the same static routing at `http://localhost:8787`; it also rebuilds first. For faster UI work, use `npm run site:dev` at `http://localhost:3002` after building the packages.

The upload directory is **`dist/site`**. Do not upload `dist`, the workspace, or the existing Vinext server output. `npm run site:build` also writes a temporary build-time renderer under ignored `outputs/`; that renderer is not deployed.

Verify the home page, every scene via `/?saver=…`, Starliner seed/mode/speed links, `/golf?hole=…`, and `/golf/lab?hole=…`. Verify `/scene/<scene>` for all eleven scenes, including URL settings, full-viewport rendering, and the OBS URL builder. Real HTML exists for every browser-source route and both Golf routes, and unknown paths return a real 404 page. The static host does not use an SPA fallback. Query settings are restored in the browser; crawlers and browsers without JavaScript see the default collection content. Scenes need JavaScript to animate.

## Initial provisioning and manual recovery

1. Sign in to your own account with `npx wrangler login`. If using a scoped Cloudflare API token instead, supply it through your environment or the hosting provider's secret settings, never this repository. `NPM_TOKEN` is not used for site deployments; all packages are public or built from the workspace.
2. Run `npx wrangler whoami` and confirm the intended account. If you belong to multiple accounts, set `CLOUDFLARE_ACCOUNT_ID` locally to choose the right one.
3. For explicit domain provisioning only, run `npm run cloudflare:deploy` with the required zone permissions. The stable Worker name is `screenjoy`. This builds and verifies the site before upload. It attaches `screenjoy.didish.art` as a Custom Domain. Both `workers.dev` and preview URLs are disabled.
4. Wrangler provisions the Custom Domain automatically in the active `didish.art` zone. Cloudflare manages its DNS and TLS. If a different service already owns the hostname, stop and review that conflict before replacing it.
5. Check the new HTTPS URL, switching scenes, dragging/expanding the demo, copying an install example, and opening shared Starliner/Golf links in a fresh tab. Try a narrow mobile screen and reduced motion. Check `/missing-page` returns 404 and Fishtank loads its seven bundled models without cross-origin requests.

The config declares the single `screenjoy.didish.art` Custom Domain for initial provisioning. Keep the Worker name stable. The public hostname also appears in canonical and social-image URLs; account identifiers and credentials stay outside the source and browser bundle. If changing domains, update both the Wrangler route and the metadata in `site/index.html` and `scripts/site/build.mjs`.

## Later deployments and CI

GitHub CI checks the static build and Wrangler dry run without Cloudflare credentials. For a release use the [protected GitHub Actions workflow](releasing.md#github-actions-owner-setup). Disable other production triggers to avoid bypassing approval.

A single **cloudflare-production** review covers npm and Cloudflare. After
registry verification, the job uses [the upload configuration](../scripts/release/wrangler.jsonc)
with the verified candidate site, no build command and no routes. It records
prior versions, runs `wrangler versions upload`, reads the exact Worker version
ID from Wrangler’s structured receipt, and runs `wrangler versions deploy`
at 100% for that ID. The workflow leaves triggers, the custom domain and DNS
alone. See [version deployments](https://developers.cloudflare.com/workers/configuration/versions-and-deployments/).

The live job checks every served file against the release manifest, including
the version and commit in `/release.txt`. Keep HTML rewriting and script
injection disabled. Only `robots.txt` may have a single leading
[Cloudflare-managed policy](https://developers.cloudflare.com/bots/additional-configurations/managed-robots-txt/).
The verifier recognizes the delimited policy and comment preamble and
requires the original bytes after it to match the release hash exactly.

The release verifier checks that each response has a single cache lifetime. Hashed JavaScript, CSS, and models under `/assets/` may be cached for a year. All other files, including HTML and `/release.txt`, require revalidation on every request. There is no service worker to pin users to an old release, no analytics integration, and no third-party font or image service. Verify `/licenses.txt` and **About → Clear saved data** in a temporary browser profile.

## Owner deliverables

- [x] Choose the hostname: `screenjoy.didish.art`.
- [x] Authenticate Wrangler to the account containing `didish.art`.
- [x] Deploy and verify the configured custom domain (September 17, 2026).
- [ ] Try the deployed gallery on your real desktop and phone.

References: [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/), [static HTML routing](https://developers.cloudflare.com/workers/static-assets/routing/static-site-generation/), [custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/), and [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/).
