# Browser voice agents

Cartlyst uses Vapi's official Web SDK for microphone/audio calls inside the application. No phone number, carrier, SIP trunk or telephone callback is used. Historical database migrations remain intact for upgrades; the former telephone callback endpoint permanently returns HTTP 410 and cannot place calls. Existing provider-account resources are not altered by this local code update.

Every store receives a dedicated local agent ID in the store-creation transaction. The backend provisions a separate Vapi assistant, including for a store with no inventory yet. If Vapi is unavailable, the store and its agent ID remain saved and setup can be retried from its workspace. Inventory imports refresh the prepared assistant. Each web call also receives a fresh, store-scoped snapshot at session request time. Mid-call edits do not change a running session; staff must confirm final stock and offer eligibility.

Set VAPI_PRIVATE_API_KEY and VAPI_PUBLIC_KEY in the ignored server environment. The private key never reaches the browser. The public key is intended for the Web SDK; configure allowed origins and assistants in Vapi. Public keys are not a security boundary for client-supplied assistant overrides. The local API limits preparation requests to four per browser session per hour and sixty across the instance daily. Public production rollout additionally needs verified users, short-lived scoped authentication, provider-enforced spend limits and abuse protection.

## Call interface

Customer listings offer Call agent and Ring me in app. The full-screen call surface replaces the dashboard during a session. On desktop it is a phone-shaped device; on mobile it fills the viewport. Accept/decline, microphone mute, supported audio-output selection, optional captions, elapsed time, SDK-driven audio levels and hang-up are connected to actual session events. Recording is disabled in the assistant configuration. Captions remain only in UI memory; Vapi may retain call logs under its account settings.

## Incoming invitations

Ring me in app explicitly opts a browser into incoming calls for that store. A server-backed invitation rings that session for up to thirty seconds. The customer must tap Accept before the microphone and Vapi voice connection start. Retailers can ring opted-in visitors visible in the store workspace. Invitations are bound to one session and one store, expire, can be declined, and can be accepted only once. The session cookie is HttpOnly/SameSite=Strict. No phone numbers or personal contact data are requested.

Only an open, opted-in application can receive invitations. Three-second polling provides presence and invitation delivery; presence expires after forty-five seconds without a heartbeat. Background browser throttling can delay delivery. A closed app cannot ring; native/push calling is not implemented. Audible ringing depends on browser autoplay rules; visual ringing remains available. Incoming calls can be disabled using the on-screen opt-out control.

## Validation

npm test runs importer, policy, browser-call configuration, isolation, expiry and SQL-limit checks without microphone use or paid Vapi calls. A live audio test requires the public key, microphone permission, Vapi provider credits, and a supported browser. Test mobile Safari/Chrome and desktop browsers for interruption, audio routing, denied microphone permission, connection loss and hang-up cleanup before production.

References: https://github.com/VapiAI/client-sdk-web and https://github.com/livekit/components-js (voice UI research; no LiveKit backend is used).
