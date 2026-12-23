# DCL Dresser photo sharing

Run `npm ci` and `npm run dev` here, then start Bevy from the project root with `npm run start -- --bevy-web`. Select **Share on X** or paste a 3D link into http://127.0.0.1:18927/. Local mode lets you preview the outfit page without opening X.

The official Wearable Preview renders a 1080 × 1350 PNG. **Share on X** creates a public page with a 1200 × 630 social card and opens an X draft with one link. X controls preview availability. If the card is missing, **Copy photo & reopen X** opens a new draft with a paste reminder. Paste the photo and remove that line before posting. Nothing posts automatically.

Visitors can rotate the outfit in 3D or share the same page again. **Copy outfit link** copies the full viewer URL for the game's importer. **TRY DCL DRESSER IN DCL** opens the World configured in src/lookLink.ts. In a scene with import support, select **3D links**, paste the copied link and select **Try on**.

## Hosting

Deploy wrangler.kv.jsonc with Workers KV or wrangler.jsonc with an R2 bucket named dcl-dresser-looks. Set photoPage in src/share.ts to the persistent HTTPS origin with trailing slash before building the public scene. For temporary Bevy testing, set PREVIEW_ORIGIN to the HTTPS workers.dev origin without trailing slash and PREVIEW_UNTIL to an ISO timestamp in an ignored photo/.dev.vars file. Only the local /?share route redirects during that window. Never commit temporary URLs or claim tokens.

The upload endpoint accepts anonymous submissions and limits request size and rate. It checks the link and PNG header but cannot prove that the image matches the look. Configure abuse controls and storage retention before a public launch. Each page stores three keys until removed. Clearing them does not clear external caches.

## Tests

From the project root, run `node --experimental-strip-types --test photo/draft.test.mjs tests/lookLink.test.mjs`. After creating a local preview page, run `node photo/check.mjs <id>` with the ID from its /look/ URL.
