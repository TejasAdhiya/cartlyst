# Cartlyst

An animated one-page brand frontend and a separate retail inventory workspace.

## Project structure
- / — Cartlyst frontend: Motion-powered reveals and parallax, animated sound wave, interactive visual conversation studio, founder story, FAQs and a coming-soon announcement.
- /workspace — Retailer and admin dashboards.
- /api — Existing server-side registration, inventory and admin endpoints.

The conversation studio uses illustrative store data and AI-generated speech for a fixed sample dialogue. It does not place real calls or record visitor audio. Tejas Adhiya is credited as the founder. No signup, payment, or lead collection is connected.

The frontend lives in app/landing.tsx and app/landing.css. The existing dashboard remains in app/dashboard.tsx and is rendered by app/workspace/page.tsx. The two experiences share the application while keeping their interface and styling separate.

## Development
Requires Node.js 22.13 or later.

Install: npm ci
Configure: copy .env.example to .env and set ADMIN_PASSWORD, a long random ADMIN_SESSION_SECRET, and OPENAI_API_KEY for natural voice previews.
Start: npm run dev
Build: npm run build

The Next.js-compatible app uses the bundled Vinext adapter to produce a Cloudflare Worker. Sites declares D1 and R2 in .openai/hosting.json. The landing frontend itself does not need store data.

Generate new schema changes: npm run db:generate
For local inventory previews, build then apply pending migrations:
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_chilly_vulcan.sql

## Verification
- node node_modules/typescript/bin/tsc --noEmit
- node --experimental-strip-types tests/inventory.test.ts
- node tests/api.test.mjs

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

Photo lookup runs after inventory saves, in batches of three, using manufacturer pages where recognized and public image search otherwise. Matches are cached for seven days and misses for five minutes. Duplicate image resolutions are collapsed. Web matches are suggestions requiring model/colour review, not guaranteed visual identification. Each product has three gallery slots and accepts JPG/PNG/WebP uploads up to 3 MB or public HTTPS image links. Unmatched products need retailer-supplied photos; no unrelated or generated product photos are inserted. Uploaded photos live in R2 and are served through store-authorized requests.

Source checking across both build targets: node node_modules/typescript/bin/tsc --noEmit -p tsconfig.check.json
Product identity/link checks: node --experimental-strip-types tests/product-identification.test.ts
