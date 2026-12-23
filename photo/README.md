# DCL Dresser photo sharing

Start Bevy from the project root with `npm run start -- --bevy-web`. **Share on X** opens the public HTTPS studio configured in src/share.ts. For local-only testing, run `npm ci` and `npm run dev` in photo and paste a 3D link into http://127.0.0.1:18927/. Local mode lets you preview the outfit page without opening X.

The scene sends the outfit to POST /studio on Vercel only when the player requests sharing or a 3D preview. A random ID replaces the long outfit in the Allow prompt. /s/ opens the photo studio and /v/ opens the viewer. Vercel Runtime Cache entries expire after ten minutes and can be evicted sooner. These links are temporary and separate from the public URL created by the web share button. Legacy links with a URL fragment still work.

The official Wearable Preview renders a 1080 × 1350 PNG. **Share on X** creates a public page with a 1200 × 630 social card and opens an X draft with one link. X controls preview availability. If the card is missing, **Copy photo & reopen X** opens a new draft with a paste reminder. Paste the photo and remove that line before posting. Nothing posts automatically.

Visitors can rotate the outfit in 3D or share the same page again. **Copy outfit link** copies the full viewer URL for the game's importer. **TRY DCL DRESSER IN DCL** opens the World configured in src/lookLink.ts. In a scene with import support, select **3D links**, paste the copied link and select **Try on**.

## Hosting

The Bevy preview uses dcl-dresser.vercel.app. Link a Vercel project with a private Blob store and its production BLOB_READ_WRITE_TOKEN. From photo, run `npm ci`, `node build-vercel.mjs` and `vercel deploy --prebuilt --prod`. The build includes the studio and the shared worker handler. Never commit credentials. Each new look stores the 3D link and both PNG files in a single private object. The public URL gives anyone with the link access to its contents. New links use a twelve-letter ID. Earlier /look/ and /try- links still resolve. Before opening X the studio checks that the public HTML references a PNG on the same origin and waits for the image to be readable. This does not guarantee that X will display a card.

The anonymous endpoint checks the link and image headers, caps the full request at 2 MB and limits each address to six uploads per minute per running function instance. This is a testing limit. It cannot prove the image matches the look. Add global abuse controls and retention before a public launch. Deleting a blob does not clear external caches.

Cloudflare alternatives use wrangler.kv.jsonc with Workers KV or wrangler.jsonc with an R2 bucket named dcl-dresser-looks. These store each look in three keys.

## Tests

From the project root, run `node --experimental-strip-types --test photo/*.test.mjs tests/lookLink.test.mjs`. After creating a local preview page, run `node photo/check.mjs <id>` with the ID from its /look/ URL.

For a new Vercel look, run `node photo/check.mjs <id> https://dcl-dresser.vercel.app` using the ID from the URL.
