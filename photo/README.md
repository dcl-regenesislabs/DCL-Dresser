# DCL Dresser photo sharing

Run `npm ci` and `npm run dev` here, then start Bevy from the project root. The preview uses http://127.0.0.1:18927/. Select **Share on X** or paste a 3D link into the studio. Run `node --experimental-strip-types --test photo/draft.test.mjs tests/lookLink.test.mjs` from the project root to test sharing.

The official Wearable Preview iframe renders a 1080 × 1350 PNG. The studio stays open for review. **Copy photo & open X** copies that PNG and opens a separate tab with the invitation and World URL configured in src/lookLink.ts. The compact draft includes the World. Select the checkbox under Share this exact outfit in 3D to add the long viewer URL. A successful copy adds a device-specific reminder to the first line. Paste into X to attach the photo and remove the reminder before posting. If copying fails, download the PNG and drag it into X. Nothing posts automatically.

**3D links** in the scene is for viewing and importing the exact outfit. The World URL opens the venue without equipping any items. The public studio also offers optional outfit pages. Only creating a page uploads the 1200 × 630 card and 3D link to the Worker. Existing /look/:id pages retain their PNG and social metadata.

## Hosting

Local photo sharing needs no Cloudflare account. For a public studio, deploy wrangler.kv.jsonc with Workers KV or wrangler.jsonc with an R2 bucket named dcl-dresser-looks. Configure photoPage in src/share.ts with the persistent HTTPS origin and trailing slash before building the scene. Without a configured public studio, the deployed scene opens an X draft with the World and no paste reminder. Never commit a temporary URL or claim token.

The upload endpoint accepts anonymous submissions and limits request size and rate. It checks the link and PNG header but cannot prove that the image matches the look. Configure abuse controls and storage retention before a public launch. Each optional card stores two keys until removed. Clearing them does not clear external caches.
