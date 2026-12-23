# DCL Dresser photo sharing

Start Bevy from the project root with `npm run start -- --bevy-web`. **Share on X** opens the public HTTPS studio configured in src/share.ts. For local-only testing, run `npm ci` and `npm run dev` in photo and paste a 3D link into http://127.0.0.1:18927/. Local mode lets you preview the outfit page without opening X.

The scene sends the outfit to POST /studio on Vercel only when the player requests sharing or a 3D preview. A random ID replaces the long outfit in the Allow prompt. /s/ opens the photo studio and /v/ opens the viewer. Vercel Runtime Cache entries expire after ten minutes and can be evicted sooner. These links are temporary and separate from the public URL created by the web share button. Legacy links with a URL fragment still work.

The official Wearable Preview renders a 1080 × 1350 PNG. **Share on X** creates a public page with a 1200 × 630 social card and opens an X draft with one link. X controls preview availability. If the card is missing, **Copy photo & reopen X** opens a new draft with a paste reminder. Paste the photo and remove that line before posting. Nothing posts automatically.

Visitors can rotate the outfit in 3D or share the same page again. **Copy outfit link** copies the full viewer URL for the game's importer. **TRY DCL DRESSER IN DCL** opens the World configured in src/lookLink.ts. In a scene with import support, select **3D links**, paste the copied link and select **Try on**.

## Hosting

The Bevy preview uses dcl-dresser.vercel.app. Link a Vercel project with a private Blob store and its production BLOB_READ_WRITE_TOKEN. From photo, run `npm ci`, `node build-vercel.mjs` and `vercel deploy --prebuilt --prod`. The build includes the studio and the shared worker handler. Never commit credentials. Each new look stores the 3D link and both PNG files in a single private object. The public URL gives anyone with the link access to its contents. New links use a twelve-letter ID. Earlier /look/ and /try- links still resolve. Before opening X the studio checks that the public HTML references a PNG on the same origin and waits for the image to be readable. This does not guarantee that X will display a card.

### Upload limits and retention

Connect an Upstash Redis database with eviction disabled. The Vercel integration provides `KV_REST_API_URL` and `KV_REST_API_TOKEN`. Set `DRESSER_HOST` to a custom hostname without the scheme if needed. The default is the project's production hostname. The deployment's own Vercel URL is also accepted. The same-origin check is a browser safeguard. The write routes still allow anonymous clients.

- Each IP gets five requests per 60 seconds on each of /studio and /looks across all Vercel instances. Redis receives an HMAC of the route and trusted address. Rate counters expire after 60 seconds.
- /looks accepts up to 2 MB per upload. The server recompresses browser PNGs losslessly and reuses an existing URL for identical packed content submitted after this upgrade.
- Redis reserves bytes and writes atomically before saving to Blob. The first reservation counts existing objects using a paginated listing. Keep this store dedicated to Dresser. Limits are 800 million bytes and 1,500 new reservations per rolling 30 days. The write window starts with the upgrade. Other provider quotas, including reads and transfer, still apply.
- Public outfits remain available without scheduled deletion. At capacity, new reservations stop with HTTP 507. Failed writes conservatively retain the byte reservation. To reconcile after manual removals, pause all writers, clear the affected digest entries and reset the byte counter so the next request lists Blob again.
- Sessions expire after ten minutes. If Redis is unavailable, new writes fail closed and existing public pages remain readable. Validation cannot prove a picture matches its outfit.

Cloudflare alternatives use wrangler.kv.jsonc with Workers KV or wrangler.jsonc with an R2 bucket named dcl-dresser-looks. These store each look in three keys and use the native Cloudflare limiter. The Redis storage budget applies only to the Vercel deployment.

## Tests

Install the photo dependencies with `npm ci --prefix photo`. The Vercel build, Wrangler and worker test generate the browser parser from src/lookLink.ts. From the project root, run `node --experimental-strip-types --test photo/*.test.mjs tests/lookLink.test.mjs`. After creating a local preview page, run `node photo/check.mjs <id>` with the ID from its /look/ URL.

For a new Vercel look, run `node photo/check.mjs <id> https://dcl-dresser.vercel.app` using the ID from the URL.

Run `node photo/check-redis.mjs` with Redis credentials for a separate concurrency check. It uses temporary test keys and never writes Blob data.
