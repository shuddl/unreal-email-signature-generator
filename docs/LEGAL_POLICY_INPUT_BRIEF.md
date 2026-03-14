# Legal Policy Input Brief (Engineering Evidence)

Last revised: March 12, 2026
Owner issues: DRA-138 (legal doc replacement), DRA-167 (App Store metadata alignment)
Prepared by: Engineering (code-backed behavior audit)

## 1) Purpose

This document gives counsel a code-evidenced summary of what Email Siggy currently does with data so legal can draft and approve production Privacy Policy and Terms text.

This is not legal advice and not final policy language.

## 2) Confidence and Scope

- Confidence rating: 🟡 90%
- Reason: High confidence in technical behavior mapping from repository code and migrations; legal interpretation and jurisdiction-specific obligations require counsel.

Scope covered:
- iOS app profile, auth, signature, analytics, banners, dynamic blocks, integrations, automations
- Supabase schema + edge functions
- Cloudflare workers for tracking/rendering/asset delivery

## 3) Immediate Blocking Facts

- `docs/PRIVACY_POLICY.md` is still a placeholder template.
- `docs/TERMS_OF_SERVICE.md` is still a placeholder template.
- App links route users to hosted legal URLs:
  - `https://emailsiggy.app/privacy`
  - `https://emailsiggy.app/terms`
- App Store metadata document also references these URLs and flags legal completion dependency.

Evidence:
- `docs/PRIVACY_POLICY.md`
- `docs/TERMS_OF_SERVICE.md`
- `app/profile/index.tsx`
- `docs/APP_STORE_METADATA.md`

## 4) Data Categories Observed In Code

### 4.1 Account and profile data

Stored profile fields include:
- full name, email, company, title, phone, website, address, avatar URL, plan

Evidence:
- `lib/types/database.ts` (`profiles` table)
- `app/profile/index.tsx`

### 4.2 Signature and campaign content data

Stored/generated content includes:
- signature config JSON and generated HTML
- signature variants and CTA destination URLs
- banner prompts/images/copy variants/links
- campaign schedule and content config
- dynamic block config (e.g., QR/countdown)

Evidence:
- `lib/types/database.ts` (`signatures`, `signature_variants`, `banners`, `campaigns`, `dynamic_blocks`)

### 4.3 Analytics and tracking data

Analytics event fields currently include:
- event type, signature ID, optional link/banner/campaign IDs
- user agent, derived device type, derived email client
- country and city (from Cloudflare headers)
- optional recipient hash, A/B variant

Separate click table fields include:
- tracking slug, clicked timestamp, referrer, device type, optional IP hash
- generated type definitions also include optional raw IP and user agent columns

Evidence:
- `workers/src/utils/log-event.ts`
- `workers/src/utils/parse-user-agent.ts`
- `workers/src/utils/extract-geo.ts`
- `workers/src/routes/pixel.ts`
- `workers/src/routes/click.ts`
- `workers/src/routes/banner.ts`
- `workers/src/routes/dynamic.ts`
- `workers/src/routes/qr.ts`
- `workers/src/routes/signature-link.ts`
- `lib/types/database.ts` (`analytics_events`, `signature_clicks`)
- `supabase/migrations/20260303000003_link_tracking.sql`

### 4.4 Integration and credential/config data

Integrations can store provider config/tokens/API keys in `integrations.config` and are used for CRM, messaging, enrichment, and calendar features.

Observed providers:
- hubspot, salesforce, pipedrive
- slack, teams, zapier, webhook
- google_calendar, calendly
- linkedin, clearbit

Evidence:
- `lib/types/integration.ts`
- `lib/stores/integrations.ts`
- `supabase/functions/oauth-callback/index.ts`

### 4.5 Enrichment data

Enrichment paths process:
- user-provided email/domain inputs
- website HTML metadata and social links
- Gravatar hash lookup
- provider enrichment via LinkedIn/Clearbit where configured
- cached domain-level enrichment result

Evidence:
- `supabase/functions/enrich/index.ts`
- `supabase/functions/enrich-contact/index.ts`
- `supabase/migrations/20260304000002_ensure_enrichment_cache.sql`

### 4.6 Billing/subscription signals

RevenueCat SDK is integrated for entitlements/offers/purchases restore.

Evidence:
- `lib/services/revenuecat.ts`
- `lib/stores/plan.ts`
- `app/paywall/index.tsx`

## 5) External Processors / Services Observed

Core infrastructure:
- Supabase (auth, Postgres, edge functions)
- Cloudflare Workers + KV + R2 (tracking routes, dynamic render cache, asset hosting)

Email delivery:
- Resend (`send-test-email`, `weekly-digest`)

AI/LLM/image generation:
- Anthropic (`generate-signature`, `generate-banner-copy`, `generate-analytics-insights`, `agent-orchestrator`)
- Google Gemini image API (`generate-banner`)

Enrichment and social intelligence:
- LinkedIn API
- Clearbit API
- Gravatar

Calendar/integration providers:
- Google OAuth + Calendar API
- Calendly API
- HubSpot OAuth/token API
- Salesforce OAuth/token API

Possible outbound messaging/webhook endpoints:
- Slack/Teams webhook URLs
- Zapier/webhook arbitrary endpoint URLs

Evidence:
- `supabase/functions/*` files listed in section 4 and by domain usage in code
- `workers/src/routes/upload.ts`

## 6) Retention, Deletion, and Lifecycle Evidence

Implemented retention evidence:
- `enrichment_cache` has a 30-day expiry column and refresh logic
- Cloudflare KV TTL used for dynamic/QR render caching (short-lived cache, not primary source of truth)

No explicit retention policy found in code/migrations for:
- `analytics_events`
- `signature_clicks`
- `crm_events_queue`
- `notifications`

Account deletion gap:
- Profile screen delete action currently signs user out; code comment indicates full deletion requires server-side implementation.

Evidence:
- `supabase/functions/enrich/index.ts`
- `supabase/migrations/20260304000002_ensure_enrichment_cache.sql`
- `workers/src/routes/dynamic.ts`
- `workers/src/routes/qr.ts`
- `app/profile/index.tsx`

## 7) Security and Access Controls Observed

Implemented controls:
- Row Level Security enabled on core tables in migrations
- User JWT verification in edge functions
- Service-role usage isolated to specific server functions/workers
- URL protocol validation in click/signature redirect handlers
- Integration event payload sanitization for email and URL fields

Notable caveats for legal wording alignment:
- Some flows explicitly bypass RLS by design via service-role for backend operations.
- Integration tokens/secrets appear stored in integration config JSON; encryption-at-rest specifics are platform-level and should be documented with infra owner.

Evidence:
- `supabase/migrations/00000000000000_initial_schema.sql`
- `supabase/functions/oauth-callback/index.ts`
- `workers/src/routes/click.ts`
- `workers/src/routes/signature-link.ts`
- `supabase/functions/sync-crm-events/contracts.ts`

## 8) Known Gaps Counsel Should Treat As Open Risks

1. Placeholder legal documents are still present in repo docs.
2. No explicit public retention schedule documented for analytics/click/event queues.
3. Account deletion workflow does not yet execute verified backend data erasure.
4. Mixed fallback domains are present (`emailsiggy.app` legal URLs vs `emailsiggy.com` worker redirect fallback), which should be reconciled in legal and product copy.
5. AI and enrichment provider disclosures need explicit processor/subprocessor language and purpose limitation text.

## 9) Counsel Decision Inputs Needed

Counsel should provide final, publication-ready language for:
- Data categories collected and lawful basis/consent language as applicable.
- Tracking disclosures for email open/click/banner/dynamic events.
- International transfer/subprocessor language for listed providers.
- Retention periods per data category (analytics, click logs, integration event queues, account records).
- User rights handling (access/deletion/correction/export) and contact method.
- Business terms: subscription billing/refunds/cancellation, acceptable use, limitation of liability, governing law.

## 10) Engineering Next Actions After Counsel Draft

1. Replace placeholders in:
   - `docs/PRIVACY_POLICY.md`
   - `docs/TERMS_OF_SERVICE.md`
2. Publish legal pages at:
   - `https://emailsiggy.app/privacy`
   - `https://emailsiggy.app/terms`
3. Verify in-app legal links remain correct in:
   - `app/profile/index.tsx`
4. Re-validate App Store metadata references in:
   - `docs/APP_STORE_METADATA.md`
5. Open follow-up engineering issues for any required legal commitments not yet implemented (retention jobs, account deletion endpoint, domain harmonization).

