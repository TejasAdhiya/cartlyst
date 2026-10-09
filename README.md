# Cartlyst

An animated one-page brand frontend and a separate retail inventory workspace.

## Project structure
- / — Cartlyst frontend: Motion-powered reveals and parallax, animated sound wave, interactive visual conversation studio, founder story, FAQs and a coming-soon announcement.
- /workspace — Retailer and admin dashboards.
- /api — Existing server-side registration, inventory and admin endpoints.

The frontend is presentation-only. The conversation studio uses illustrative data and does not place real calls. Tejas Adhiya is credited as the founder. No signup, payment, or lead collection is connected.

The frontend lives in app/landing.tsx and app/landing.css. The existing dashboard remains in app/dashboard.tsx and is rendered by app/workspace/page.tsx. The two experiences share the application while keeping their interface and styling separate.

## Development
Requires Node.js 22.13 or later.

Install: npm ci
Configure: copy .env.example to .env and set ADMIN_PASSWORD plus a long random ADMIN_SESSION_SECRET.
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

Category suggestions currently use product-name/category-hint rules, not a language-model service. Voice calling and sentiment analysis are future work.

## Brand artwork
Asset: public/images/cartlyst-sonic.webp
Generated with the built-in ImageGen tool. Prompt: a single twisting liquid-chrome sound ribbon forming an almost toroidal sonic sculpture, silver and graphite with acid-lime reflections, hovering above an almost-black green studio floor, dramatic softbox highlights, central 3:2 composition, no text, logos, interface or additional objects.
The output was optimized to WebP for the frontend. It is original generated campaign artwork rather than a real retail product.

The purchased custom domain has not been configured because its name and DNS details have not been supplied.
