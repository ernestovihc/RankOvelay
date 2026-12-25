# Optional authorized artwork

RankOverlay does not ship Valve or FACEIT graphics. The default indicators are original text/shape graphics.

If you have documented permission to display the artwork in your intended use, add PNG files here and enable only those files in `../artwork-config.mjs`. For publicly hosted deployments, confirm permission for public hosting/distribution and for the intended stream usage, including monetized streams where applicable.

## Names (transparent PNG is recommended)

- `dota-11.png` through `dota-15.png`, then 21–25, 31–35, 41–45, 51–55, 61–65, 71–75 and `dota-80.png` (Immortal).
- `faceit-1.png` through `faceit-10.png`.
- `dota-logo.png` and `faceit-logo.png` (compact logo marks).

Recommended size: 128 × 128 or 256 × 256 px for medals, 64 × 64 px for logo marks. Prefer a tight transparent canvas, preserve original artwork without stretching or modification. Do not upload credentials, unlicensed files, scripts or HTML here.

Example for an operator who has rights for the corresponding images:
```js
export const artwork = Object.freeze({
  dotaMedals: Object.freeze([61]),
  faceitLevels: Object.freeze([7]),
  logos: Object.freeze(['dota','faceit'])
});
```

After modifying the config, increment the query-string version on its import in `public/app.js` and on the app script in `public/index.html`, then redeploy. If a filename is missing or cannot be decoded, RankOverlay keeps the original fallback. It never hotlinks third-party artwork and never accepts asset URLs from viewers or the rating APIs. The default config makes no artwork requests.

The MIT license covers the project's code and original graphics, not third-party artwork. Keep written permissions and any required attributions with the assets. See the [FACEIT Terms](https://www.faceit.com/en/terms) (section 34) and [Steam Subscriber Agreement](https://store.steampowered.com/subscriber_agreement/) (section 2.D).
