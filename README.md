# Cart List

A first version of the retailer and admin inventory workspace.

## Features
- Retailer store registration without usernames or passwords.
- A signed, HttpOnly browser cookie grants management access to stores registered in that browser.
- Server-validated admin login and a network-wide store directory.
- Excel (.xlsx and .xls) and CSV import, title/header detection, column mapping, optional multi-sheet import, editable product review, and category suggestions.
- Stock counts, prices, SKUs and offers. Missing quantities remain unknown.
- Atomic inventory replacement with upload history, durable D1 records and original spreadsheet storage in R2.
- Mobile layouts, keyboard-accessible controls and error states.

Category suggestions use product-name and category-hint rules, not a language-model service. Unknown products are flagged for review. Spreadsheet import is limited to 5 MB and 500 products per saved inventory. A new import replaces the complete inventory of the selected store.

## Running locally
Requires Node.js 22.13 or newer. Install locked dependencies with npm ci. Copy .env.example to .env and set ADMIN_PASSWORD and a long random ADMIN_SESSION_SECRET.

Generate schema changes with npm run db:generate. Build with npm run build, then apply each pending local migration:
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_chilly_vulcan.sql

Start with npm run dev. Open the URL printed by the server.

## Checks
- node node_modules/typescript/bin/tsc --noEmit
- node --experimental-strip-types tests/inventory.test.ts
- node tests/api.test.mjs (development server and local migrations required; creates local QA store data)

The first two checks are read-only. API checks register a test store and exercise uploads in the local database. Local records are not production seed data.

## Access
Admin runtime credentials are managed through Sites secrets and never embedded in browser source. Production begins with no stores. Retailers use a browser capability cookie rather than accounts; clearing cookies or switching devices loses store management access. Store IDs alone do not authorize reads or writes. The current hosted version is private to the owner. Sharing with retailers and account recovery can be added when requested.

An optional browser WebMCP inventory-filter tool is feature-detected. A supported WebMCP browser context was unavailable for execution validation in this session.

Calling, voice AI and sentiment analysis are reserved for a future version.
