# Cartlyst

An animated one-page brand frontend and a separate retail inventory workspace.

## Project structure
- / — Cartlyst frontend: Motion-powered reveals and parallax, animated sound wave, interactive visual conversation studio, founder story, FAQs and a coming-soon announcement.
- /workspace — Retailer and admin dashboards.
- /api — Existing server-side registration, inventory and admin endpoints.

The conversation studio uses illustrative store data and AI-generated speech for a fixed sample dialogue. It does not place real calls or record visitor audio. Tejas Adhiya is credited as the founder. No signup, payment, or lead collection is connected.

The frontend lives in app/landing.tsx and app/landing.css. The existing dashboard remains in app/dashboard.tsx and is rendered by app/workspace/page.tsx. The two experiences share the application while keeping their interface and styling separate.

## Development
Use Node.js **22.16.0**, pinned in `.nvmrc` and the Dockerfile. The development machine used for the photo-fix checks had Node.js 24.19.0; the Docker image still needs a Docker-capable host for verification.

Install: `nvm install && nvm use`, then `npm ci --include=dev --include=optional`
Configure: copy .env.example to .env and set ADMIN_PASSWORD, a long random ADMIN_SESSION_SECRET, OPENAI_API_KEY for natural voice previews.
Start: `npm run dev` → http://localhost:5173/workspace
Build: `npm run build`

The Next.js-compatible app uses the bundled Vinext adapter to produce a Cloudflare Worker. Sites declares D1 and R2 in .openai/hosting.json. The landing frontend itself does not need store data.

Generate new schema changes: npm run db:generate
For local inventory previews, build then apply pending migrations:
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_chilly_vulcan.sql

## Verification
- `npm test` — single offline command: typecheck, parsing/matching/security tests and actual inventory/photo route handlers against isolated SQLite and fake R2. Requires installed dependencies, not a running server or credentials. Network calls in route tests are blocked/mocked.
- `npm run build` — Cloudflare/Vinext production build.
- `node tests/api.test.mjs` — optional integration smoke test against a running local server; not part of the offline suite.

The API check requires a running local server and migrations, and creates local QA data. Browser QA also covered desktop/mobile frontend rendering, navigation, the visual conversation preview, pause/resume, scenario changes, FAQ controls and the separate workspace.

## Inventory workflow
Retailers register stores without passwords. A signed, HttpOnly browser capability cookie grants access to stores created in that browser. Clearing cookies or switching devices loses management access. Store IDs alone do not authorize reads or writes.

The import supports Excel (.xlsx, .xls) and CSV, messy title/header rows, editable column mapping, optional multi-sheet imports, category suggestions and review. Missing quantities remain unknown. An import replaces the selected store's complete inventory. Limits: 5 MB and 500 products per inventory.

Store, product and import records are durable in D1. Original spreadsheets are retained in R2. Admin credentials belong in runtime secrets and are never embedded in frontend code or committed.

Category suggestions currently use product-name/category-hint rules, not a language-model service. Live phone calling and sentiment analysis are future work; the landing-page voice is an AI-generated preview of fixed sample lines.

## Brand artwork
Asset: public/images/cartlyst-sonic.webp
Generated with the built-in ImageGen tool. Prompt: a single twisting liquid-chrome sound ribbon forming an almost toroidal sonic sculpture, silver and graphite with acid-lime reflections, hovering above an almost-black green studio floor, dramatic softbox highlights, central 3:2 composition, no text, logos, interface or additional objects.
The output was optimized to WebP for the frontend. It is original generated campaign artwork rather than a real retail product.

The purchased custom domain has not been configured because its name and DNS details have not been supplied.

## Vercel frontend deployment
Import the repository in Vercel with the project root at the repository root. vercel.json selects Next.js, npm run build:vercel, and .next automatically. Node.js is pinned to 22.x.

The Vercel build uses the standard Next.js compiler and generates .next/routes-manifest.json. It includes .tsx page conventions while leaving the Cloudflare-specific app API handlers in the separate Vinext build. The root api/call-voice.ts function serves the fixed voice preview on Vercel; set OPENAI_API_KEY in Vercel's server environment. Imports of ordinary TypeScript modules are still supported.

Vercel serves the frontend at /. /workspace redirects to the existing Cloudflare-hosted workspace. Optionally set RETAIL_WORKSPACE_URL in Vercel to change that destination. Do not configure admin secrets or expect D1/R2-backed inventory APIs to run on Vercel. Generated voice clips are cached by the hosting platform; the first uncached request uses OpenAI speech generation.

The existing Cloudflare/Sites workflow still uses npm run build. Its routes and persistent storage are unchanged.

## Persistent local prototype and product catalog
Local development keeps the SQLite database and uploaded files in .wrangler/state. Startup applies pending Drizzle migrations without resetting records, and writes a snapshot in .wrangler/backups before a schema upgrade. In local development only, store records are shared across browser sessions on this computer. The production build does not enable that shared prototype mode; stores remain protected by retailer cookies or their trusted platform user identity.

The product catalog now supports editing name, SKU, brand, model, category, price, offers and stock. Card controls atomically record sales/restocks, prevent negative quantities, and use request IDs to prevent duplicate adjustments. The editor rejects outdated saves rather than overwriting another change. Matching products retain their photos and adjustment request IDs across spreadsheet replacements.

Photo resolution follows the supplier → verified manufacturer → exact-identifier catalog flow below. Bundled photos are attached during the inventory transaction; remaining lookup runs in batches of three while the catalog is open. Each product has three slots and accepts JPG/PNG/WebP uploads up to 3 MB or public HTTPS image links. Downloaded manufacturer/catalog photos and uploaded photos live in R2 and are served through store-authorized requests. Supplier links remain external URLs. No unrelated or generated product photos are inserted.

Source checking across both build targets: node node_modules/typescript/bin/tsc --noEmit -p tsconfig.check.json
Product identity/link checks: node --experimental-strip-types tests/product-identification.test.ts

## Accurate photos on inventory upload

**To get a real photo for every row, supply a supplier image feed or exact catalog identifiers.** Product names alone cannot reliably identify an appliance model, laptop generation or finish. Search thumbnails and AI-generated lookalikes are not a product catalog.

1. Download **Sample sheet** in the workspace, or use `public/inventory-template.csv`. Existing six-column files still import.
2. For guaranteed image assignment, add `Image URL`, optionally `Image URL 2` and `Image URL 3`, using supplier-approved public HTTPS image files. Each product must have at least one valid, accessible image link for complete photo coverage. The importer previews links and rejects unsafe/malformed ones. URL validation does not guarantee that an external host will keep serving a photo.
3. Without supplier photos, an exact bundled manufacturer model/finish is attached immediately. Retailer photos from earlier imports are preserved when new links are blank. Explicit new supplier links replace that row's gallery.
4. For unbundled, sufficiently specific model names, automatic lookup discovers official manufacturer pages. Only exact Product records from allowlisted official pages and image hosts are accepted. This sends the product model query to Bing and fetches public manufacturer pages. Recommendations, sibling models, search thumbnails and generic social images are excluded; public sources can block requests or omit structured product data.
5. If that fails and `Barcode / GTIN`, `Manufacturer part number`, or `Icecat ID` is present, Open Icecat is tried. Set the optional server-only `ICECAT_API_TOKEN` and `ICECAT_CONTENT_TOKEN`; catalog coverage and redistribution rights depend on the supplier/account. Missing credentials do not suppress bundled photos.
6. Remaining gaps explicitly request a model/photo. Use **Retry missing photos**, add a more precise model/identifier in the editor, or upload a store photo. Internet lookup requires the catalog tab to remain open; it is not a durable background job. Re-opening resumes unfinished rows.

Delimited SKU finish suffixes (`BLK`, `SLV`, `BLU`, `GRY`, etc.) are now used when the product name has no explicit colour. They never become manufacturer part numbers. An unavailable finish is not replaced by a different colour. Reference galleries are labeled **Model reference** rather than implying exact colour/configuration. Updating the SKU or identity invalidates automatic photos; old wrong-colour photos are backed up, not silently retained. Unverified legacy search stays preview-only.

### Supplied 35-row workbook

The original six headers are now recognized, including `SKU / code`, `Stock quantity`, `Price (₹)`, `Offer / discount` and `Category hint`. The attached sheet normalizes to **35 products / 174 units**, with no missing SKUs or invalid rows. The deterministic audit found **5 rows with bundled photos** (2 finish matches, 3 labeled model references), **9 requiring online lookup**, and **21 requiring identifiers or supplier photos**. These are availability classes, not a claim that all online matches succeeded. In particular, black/silver iPhone 17 Pro rows no longer get the orange gallery.

Run an audit against any local spreadsheet without accessing the network:

```sh
node --experimental-strip-types scripts/audit-inventory.ts path/to/inventory.xlsx
```

See `reports/inventory-image-audit.md` for the sample's gaps. Do not commit private supplier inventories, credentials or local storage.

## Clean Linux / Docker

Run from a clean checkout with Docker Compose 2.24 or later.

```sh
docker compose up --build
```

Open [Cartlyst](http://localhost:5173). The main screen, retailer workspace, sample inventory uploads, and customer catalogue run with no `.env` file. The named volume keeps SQLite and uploaded files across restarts.

To enable customer voice calls, copy `.env.example` to `.env`, set `VAPI_PRIVATE_API_KEY` and `VAPI_PUBLIC_KEY`, and recreate the container with `docker compose up`. Allow the app's origin on the Vapi public key. Browser microphone access requires localhost or HTTPS. Retailer voice stock updates use Vapi for transcription and spoken readback. The adjustment is validated in Cartlyst and saved after spoken confirmation. To enable the admin dashboard, use the ID `admin` and configure `ADMIN_PASSWORD` and `ADMIN_SESSION_SECRET`. The server also accepts `ADMIN_PASSWORD_HASH` in `pbkdf2-sha256:<16-byte-hex-salt>:<32-byte-hex-digest>` format at 100,000 iterations. The hash takes precedence.

The Compose setup uses local D1/R2 emulation and publishes port 5173 by default. Use the deployment below for managed public storage and HTTPS.

### Standalone Cloudflare deployment

The existing Sites deployment and Vercel landing deployment remain supported. For your own Cloudflare account, from this project directory:

```sh
npm ci --include=dev --include=optional
npm test
npm run build
node node_modules/wrangler/bin/wrangler.js login
node node_modules/wrangler/bin/wrangler.js d1 create cartlyst-db
node node_modules/wrangler/bin/wrangler.js r2 bucket create cartlyst-media
cp wrangler.deploy.example.jsonc wrangler.deploy.json
```

Edit the ignored `wrangler.deploy.json` and replace `REPLACE_WITH_YOUR_D1_DATABASE_ID` with the ID returned above. Then:

```sh
node node_modules/wrangler/bin/wrangler.js d1 migrations apply cartlyst-db --remote --config wrangler.deploy.json
node node_modules/wrangler/bin/wrangler.js secret put ADMIN_PASSWORD --config wrangler.deploy.json
node node_modules/wrangler/bin/wrangler.js secret put ADMIN_SESSION_SECRET --config wrangler.deploy.json
node node_modules/wrangler/bin/wrangler.js deploy --config wrangler.deploy.json
```

Enter secrets directly into Wrangler's prompts, never into source files. Enable browser calls with `VAPI_PRIVATE_API_KEY` and `VAPI_PUBLIC_KEY` using the same command, and add the deployed HTTPS origin to the public key in Vapi. Optional `ICECAT_API_TOKEN`, `ICECAT_CONTENT_TOKEN` and `OPENAI_API_KEY` use the same `secret put` command. Repeat build, migration apply and deploy for updates; migrations are tracked and already-applied SQL is not repeated. These account-backed deployment commands have not been executed in this change.

### Railway private demo

Connect the GitHub repository to a single Railway service. Railway builds its Dockerfile. Attach a persistent volume at `/app/.wrangler` before deploying so inventories, uploads and activity survive releases. Set `RAILWAY_RUN_UID=0` for the mounted directory; the container initializes ownership and drops to the unprivileged Node user before launching Cartlyst.

Set these in the Railway service's **Variables** panel. Set `PORT=5173` for the public domain below.

| Variable | Value |
| --- | --- |
| `CARTLYST_ACCESS_PASSWORD` | Leave blank for direct link access. For private access, set a unique password with at least 16 characters. Invitees sign in as `cartlyst`. |
| `CARTLYST_SEED_DEMO` | `1` to provision Reliance Digital Andheri with an empty inventory on a fresh volume. |
| `ADMIN_PASSWORD` | A separate strong password for the store operator. |
| `ADMIN_SESSION_SECRET` | A separate, long random value. |
| `VAPI_PRIVATE_API_KEY`, `VAPI_PUBLIC_KEY` | Optional for initial deployment. Set both to enable voice calls with the current Vapi account. |

Under **Networking**, generate the public HTTPS domain on port `5173`, then allow that HTTPS origin in the Vapi public key settings. For a link-only submission, leave the demo password blank. Railway deployments send a `noindex` header. Anyone who obtains the link can open the demo. The Vapi private key stays on the server. You may set `CARTLYST_PUBLIC_ORIGIN` to an exact HTTPS origin if you use a custom domain.

To edit the pre-created demo store, open the retailer workspace, select **Admin** and enter the separate admin password. Switch back to **Retailer**, select **Edit store** for Reliance Digital Andheri, and upload the workbook. Other invited users can browse inventory, call the agent if Vapi is configured, and manage stores they create on their own browser. They cannot edit the pre-created demo store. This setup uses a single persistent Railway service. A Vercel deployment is optional for a separate landing page.
