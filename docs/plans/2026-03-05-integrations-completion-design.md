# Integrations Completion — Design Doc

**Date:** 2026-03-05
**Branch:** feat/phase2-block-system
**Status:** Approved

---

## Context

The integration system has 11 defined providers across four categories (CRM, messaging, automation, calendar, enrichment). As of this design:

- **Fully working (4/11):** Slack, Teams, Zapier, Webhook — test-integration + webhook config
- **OAuth complete, test stub (2/11):** HubSpot, Salesforce — OAuth + CRM sync works; testConnection returns "not yet supported"
- **Stub only (5/11):** Pipedrive, Google Calendar, Calendly, LinkedIn, Clearbit — "Setup coming soon" in UI, no backend

**Security issues:**
- SQL injection in `sync-crm-events` Salesforce SOQL (raw email embed)
- OAuth client IDs hardcoded in store source

---

## Feature 1 — AI Enrichment (LinkedIn + Clearbit)

### Goal
Passively enrich contact data as recipients open emails. Zero manual data entry for sales reps.

### Config UI
When user taps LinkedIn or Clearbit in the integration hub, show a bottom sheet with:
- Masked API key text field
- "Auto-enrich on open" toggle (off by default)
- "Test Connection" button
- Save / Cancel actions

Uses existing `updateConfig(id, config)` store action. Config stored as `EnrichmentConfig` (`apiKey`, `autoEnrich`).

### Backend: test-integration
Add real implementations in `supabase/functions/test-integration/index.ts`:

- **LinkedIn:** `GET https://api.linkedin.com/v2/me` with `Authorization: Bearer {apiKey}` — validates token is active
- **Clearbit:** `GET https://person-stream.clearbit.com/v2/combined/find?email=test@clearbit.com` with HTTP Basic auth (`{apiKey}:`) — validates key

Both update integration status to `active` on success, `error` + message on failure.

### Auto-Enrich Trigger
The Cloudflare pixel worker fires on each signature open event. When processing an open:
1. Check if the recipient org has an active enrichment integration with `autoEnrich: true`
2. If yes: POST to the existing `enrich` Supabase edge function with `{ recipientEmail, orgId }`
3. The `enrich` function stores normalized contact data in `enriched_contacts`

This is purely additive — the `enrich` edge function already exists.

### Value to User
- Contacts enriched passively as emails are opened — no manual CRM data entry
- Sales reps see company size, industry, LinkedIn title in-app
- Opt-in via toggle — no surprise data collection

---

## Feature 2 — Calendar Intelligence (Google Calendar + Calendly)

### Goal
Detect upcoming events and proactively suggest the right banner + signature combination via push notification.

### Google Calendar Config
Extend the existing OAuth infrastructure:

1. Add `google_calendar` to `OAUTH_PROVIDERS` in the screen
2. `startOAuthFlow('google_calendar')` → Google OAuth URL:
   ```
   https://accounts.google.com/o/oauth2/v2/auth
     ?client_id={{GOOGLE_CLIENT_ID}}
     &response_type=code
     &scope=https://www.googleapis.com/auth/calendar.readonly
     &redirect_uri=emailsiggy://oauth-callback
     &access_type=offline
     &state=google_calendar
   ```
3. `completeOAuthFlow('google_calendar', code)` → add `google_calendar` case to `oauth-callback` edge function
   - Token endpoint: `POST https://oauth2.googleapis.com/token`
   - Returns `access_token`, `refresh_token`, `expires_in`
   - Stored as `CalendarConfig` with `accessToken`, `refreshToken`, `calendarId = 'primary'`

### Calendly Config
API key based (Personal Access Token):
- Config UI: text field for PAT, "Test Connection" button
- `testConnection`: `GET https://api.calendly.com/users/me` with `Bearer {apiKey}`
- Stored as `CalendarConfig.accessToken` (no refresh token needed)

### Event Detection Edge Function (`check-calendar-events`)
New Supabase edge function, callable on demand and by external cron:

1. Fetch all active `google_calendar` + `calendly` integrations for requesting user
2. **Google Calendar:** `GET https://www.googleapis.com/calendar/v3/calendars/primary/events`
   - Params: `timeMin=now`, `timeMax=now+48h`, `singleEvents=true`, `orderBy=startTime`
   - Refresh `accessToken` if within 60 seconds of `expiresAt` (same pattern as `sync-crm-events`)
3. **Calendly:** `GET https://api.calendly.com/scheduled_events`
   - Params: `min_start_time=now`, `max_start_time=now+48h`, `status=active`
   - Paginate if needed (max 100 per page)
4. Return normalized event list: `{ name, startTime, type, provider }`

### Banner + Signature Matching
Fuzzy keyword matching between event title and user's content:

- Normalize both to lowercase, strip punctuation
- Check if any word in the event title appears in the banner name or signature name/title
- Examples: event "Q1 Product Demo" → matches banner "Demo" and signature "Solutions Engineer"
- If multiple matches: surface all (user chooses in notification)
- No match: suggest any active banner + primary signature

### Push Notification
When upcoming events found:
- Check user has push permission (existing notifications store)
- Send via Expo Push API:
  - **Title:** `"Upcoming: [Event Name]"`
  - **Body:** `"Activate your '[Banner Name]' banner + '[Signature Name]' signature for tomorrow?"`
  - **Data:** `{ action: 'smart-suggest', bannerId, signatureId }` — deep-links to suggestion modal
- Rate limit: max 1 notification per event per user (de-duplicate by event ID stored in integration config)

### Value to User
- Calendar connects to what they're actually doing — no more forgetting to switch banners before a big call
- Passive intelligence: the right banner + signature surfaced at the right moment
- Works for both org users (Google Workspace) and individuals (Calendly)
- Signature switching included — complete presentation package for upcoming meetings

---

## Security Fixes (bundled, production-ready)

### 1. Salesforce SOQL Injection
**File:** `supabase/functions/sync-crm-events/index.ts` ~line 248

**Fix:** Validate `recipientEmail` matches email regex before use; strip single-quote characters:
```typescript
function sanitizeEmail(email: string): string | null {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) return null;
  return email.replace(/'/g, ''); // strip quotes to prevent SOQL injection
}
```
If sanitization returns null, skip contact lookup for that event.

### 2. HubSpot + Salesforce testConnection Stubs
**File:** `supabase/functions/test-integration/index.ts`

- **HubSpot:** `GET https://api.hubapi.com/crm/v3/objects/contacts?limit=1` with `Authorization: Bearer {accessToken}` — proves token is valid
- **Salesforce:** `GET {instanceUrl}/services/data/v58.0/` with `Authorization: Bearer {accessToken}` — proves instance reachable

---

## Implementation Order

### Milestone 1: AI Enrichment (Feature 1)
1. Config UI for LinkedIn + Clearbit (bottom sheet modal)
2. `test-integration`: LinkedIn + Clearbit implementations
3. Auto-enrich trigger in Cloudflare pixel worker
4. Tests: screen integration tests + store tests for EnrichmentConfig flow

### Milestone 2: Calendar Intelligence (Feature 2)
1. Google Calendar OAuth: extend `startOAuthFlow`, `completeOAuthFlow`, `oauth-callback` edge function
2. Calendly config UI + test-integration implementation
3. `check-calendar-events` edge function
4. Banner + signature matching logic
5. Push notification dispatch
6. Tests: edge function tests + store tests

### Milestone 3: Security + Stubs (bundled)
1. Fix Salesforce SOQL injection
2. Implement HubSpot + Salesforce testConnection
3. Regression tests

---

## Value Proposition Summary

| Feature | User Value |
|---|---|
| LinkedIn enrichment | Know who's reading your emails without manual CRM lookups |
| Clearbit enrichment | Company context (size, industry) appears automatically |
| Auto-enrich on open | Passive intelligence — no user action required |
| Google Calendar detection | Never forget to switch banners before an important call |
| Calendly integration | Meeting context drives signature + banner recommendations |
| Banner + signature matching | Complete professional presentation, not just banners |
| Push notifications | Timely nudge at the moment it matters most |
| Security fixes | Production-grade — no SOQL injection risk |
