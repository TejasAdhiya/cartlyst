# Browser conversations and retailer inquiry insights

Customers open **My conversations** from `/customer`, or the history icon beside a store's Call agent button. `/customer/history?store=…` filters history to that store. Retailers select their store in `/workspace`, then open **Conversations** or **Call insights**.

Connected calls end with a short animated outro and automatically return to the underlying dashboard after 2.8 seconds. Normal Vapi transport cleanup after hanging up is ignored. Failures before connecting keep a useful retry error. Call controls and SDK events share a guarded completion path, so local/remote hang-up cannot finish twice.

## Persistence and access

`0009_conversations.sql` adds `web_conversations`, leaving existing stores and inventories intact. The local migration script backs up SQLite before applying it. New preparations store a browser session hash, the expected store assistant and the product snapshot. The SDK's returned call ID is associated with this preparation only after a server-side Vapi lookup verifies its web-call type, store assistant and creation window. Call IDs are globally unique across conversations.

The server retrieves Vapi transcripts using its private key. It keeps only customer and assistant turns; system prompts and tool messages never reach history. Browser-supplied transcript text is not accepted. The caller's HttpOnly/SameSite cookie scopes customer reads; store history and insights require the existing `canManage` check. The local prototype's existing shared retailer access still applies. The browser session cookie lasts up to 90 days; clearing browser cookies loses access to its customer history. There is no cross-device customer identity yet.

On call completion the client retries provider synchronization. History also reconciles pending linked records while open, with a per-record cooldown. Transcripts may take time to become available; missing transcripts remain pending rather than being invented. Existing calls made before this feature cannot safely be assigned to a customer browser and are not automatically backfilled. No new recording is enabled.

## Plotly metrics

The Plotly Cartesian bundle is loaded only when charts render. It provides interactive zoom, hover, reset and PNG export. Product bars open a transcript search. All views support empty data, fetch errors, 7/30/90-day ranges and reduced motion.

- **Completed conversations:** ended provider calls with a start timestamp; failed preparations are excluded.
- **Product inquiries:** distinct conversations in which customer speech contains a complete supported catalog model. Repetitions count once per model per conversation; assistant recommendations alone do not count. Known ambiguous variants are rejected. This conservative text matcher can miss abbreviated or incorrectly transcribed names; unmatched conversations remain visible for review.
- **Out-of-stock inquiries:** matching model variants were all explicitly zero in the call's saved inventory snapshot. Unknown stock is not treated as zero. These are opportunities to review, not confirmed lost sales.
- **Inquiry themes:** documented keyword-based themes, allowing multiple themes per conversation. These are not an LLM intent or sentiment assessment.
- **Call rhythm:** daily completed calls, using UTC calendar dates.
- **Activity heatmap:** weekday/hour at call start in India Standard Time.

Analytics are computed from the newest 2,000 conversations in the selected range. A visible notice identifies truncation and suggests a shorter range. Inquiry counts are not purchase counts, conversion rates, revenue forecasts or live stock.

## Validation

`npm test` covers transcript role filtering, exact/ambiguous model matches, customer-only demand signals, duplicate inquiry rejection, stock snapshots, time zones, provider verification, customer/store isolation, duplicate call-ID rejection, and the real provider's local/remote completion and late-error handlers with an offline SDK. UI checks use isolated synthetic fixtures without database writes; fixture routes are removed after QA. A new live call is not placed by automated tests.
