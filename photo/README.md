# DCL Dresser share cards

Use Node 22. Inside this directory, run `npm ci` followed by `npm run dev`. Start the Bevy preview separately from the project root. Choose Share → Share card or open http://127.0.0.1:18927/ and paste a Dresser 3D link. Wrangler stores test data under .wrangler. Local links cannot be fetched by X.

The official Wearable Preview iframe renders a 1080 × 1350 PNG. Create share card saves a landscape 1200 × 630 PNG and the outfit link in R2. The Worker serves a public HTML page with Open Graph and X metadata at /look/:id, and a PNG at /look/:id.png. The X draft contains the page URL. X controls when and whether it displays the image. Nothing posts automatically.

## Hosting

Use an authenticated Cloudflare account with R2 enabled. Run `npx wrangler r2 bucket create dcl-dresser-looks` once, then `npm run deploy`. Set photoPage in ../src/share.ts to the resulting HTTPS URL with a trailing slash and rebuild the scene. The bucket itself should stay private.

The upload endpoint accepts anonymous submissions. It limits request size and rate and checks the link and PNG header. It cannot prove the image matches the look. Before opening it to a public audience, configure abuse controls and storage retention for your account. Both objects (id and id.png) remain until removed. Clearing them does not clear external caches.

Post on X opens `/?draft=x#<3D link>` directly. This mode saves a public card automatically before opening the X composer. Canceling the draft does not remove the card. Local development omits the private URL from the draft. The studio attempts to copy a PNG before opening X. If the write fails or stalls, use Copy photo & open X. On success, the editable draft includes a localized paste shortcut. Delete that line before posting. The browser cannot attach the PNG directly through X Web Intent. Share → Share card keeps manual camera controls and waits for an explicit save.

## KV test deployment

Use the separate wrangler.kv.jsonc configuration for Workers KV. This stores two keys per card. For a temporary deployment, run `npx wrangler deploy --temporary --config wrangler.kv.jsonc` after accepting the Cloudflare terms. Keep the claim URL private and check the reported expiration. Temporary links expire unless the account is claimed.

To test the public composer from Bevy without changing the scene, set PREVIEW_ORIGIN (HTTPS workers.dev origin without trailing slash) and PREVIEW_UNTIL (ISO UTC expiry) in photo/.dev.vars. Restart the local Worker if necessary. Only Post on X redirects to the public studio. Regular Share stays local. Remove the overrides when done.
