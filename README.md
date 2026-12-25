# RankOverlay

Open-source OBS rank overlay for Dota 2 and CS2 / FACEIT.

[English](README.md) · [Русский](README.ru.md) · [Українська](README.uk.md)

Виджет рейтинга и последних матчей для OBS. / Віджет рейтингу й останніх матчів для OBS.

**Status: development preview.** A hosted development preview is available at https://rankoverlay.ernest-ovich.workers.dev/; it is not a production SLA. The built-in rank artwork is original to RankOverlay, not official Valve or FACEIT artwork. Vanity Steam links are not yet supported.

## What it does

- Two compact vertical rows (320 × 180 px), transparent OBS background.
- Dota 2 medal from OpenDota (no MMR).
- CS2 FACEIT skill level and ELO from the official FACEIT Data API.
- Five latest available results (green W / red L, newest on the right). Dota: ranked lobby matches; FACEIT: completed CS2 matches, not guaranteed to affect ELO. Unknown results are shown as dashes.
- Automatic refresh every five minutes. Displays stale or unavailable instead of making up ratings.
- No user login or API keys. The service operator supplies their own FACEIT server-side key.
- English, Russian and Ukrainian setup, localized rank names, generated OBS URL and preview.
- Original RankOverlay graphics by default: eight metallic Dota crest families with division marks, ten angular FACEIT levels, and two game monograms, with optional operator-authorized rank and logo PNGs. No third-party assets are bundled or hotlinked. See [artwork setup](public/artwork/README.md).

## Run and deploy (operator only)

The Worker serves the static configuration page and API on one origin. This avoids CORS proxies and separate hosting. GitHub is the source repository; GitHub Pages is not needed.

1. Install Node.js and create a Cloudflare account on the Free plan.
2. Clone this repository and run `node --test tests/*.test.mjs`.
3. Run `npx wrangler@4 login`, then deploy with `npx wrangler@4 deploy`.
4. In the terminal run `npx wrangler@4 secret put FACEIT_API_KEY`. Paste your **server-side** key only into the secret prompt. Never put it in a file, screenshot, browser URL, or GitHub.
5. Open the deployed HTTPS Worker address. Enter a public Dota account ID, Dotabuff profile URL, or numeric Steam profile URL; enter a FACEIT nickname/profile URL. Generate OBS URL.
6. Add the URL to OBS Browser Source at 320 × 180 px (320 × 88 for one game).

For local development, use `npx wrangler@4 dev` and the local address it prints. If necessary, add a test key to a local ignored .dev.vars file, never commit it. Existing OBS sources need their height increased to 180 px (88 px for one game).

## Data and privacy

Requests use only public profile identifiers. The overlay queries OpenDota directly from the viewer’s browser, without credentials, and queries FACEIT through our Worker. The Worker returns only rank fields, up to five W/L results and history status, and fetch timestamp and caches results for five minutes per Cloudflare location. It also retains an optional /api/dota endpoint for diagnostics; the overlay does not use it or switch to it when rate limited. The Dota history request uses its own cooldown; FACEIT history failure does not discard a valid rating. The overlay backs off on HTTP 429 and does not rotate identities or retry via an alternative route. No account passwords, tracking scripts, or application user database. The hosting provider and upstream APIs may process IP addresses and request metadata under their own policies. Do not put private data or secrets into profile fields.

The server restricts requests to fixed upstream endpoints and GET, validates identifiers, blocks redirects, times out upstream calls, and applies per-client and per-provider rate-limit bindings. These Cloudflare limits are approximate and per location, not a global quota. Confirm upstream terms and quotas before public launch, monitor traffic and add a global quota or stricter controls if necessary. If you operate the Worker, disclose your hosting/logging settings.

## Sources

- [FACEIT Data API](https://docs.faceit.com/docs/data-api/)
- [FACEIT API keys](https://docs.faceit.com/getting-started/authentication/api-keys/)
- [OpenDota API](https://opendota.apidocumentation.com/)
- [Cloudflare Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/)
- [Cloudflare rate-limit bindings](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)

Code and original graphics licensed under MIT; third-party artwork is excluded. Dota 2, CS2, and FACEIT names belong to their respective owners; no affiliation or endorsement is implied.
