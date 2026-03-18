# Infrastructure-First Deployment Design

**Goal:** Get the full Email Siggy feature set live and working end-to-end by deploying infrastructure, fixing the one known bug, and testing every critical flow.

**Context:** The codebase is feature-complete (14 phases, 29 stores, 22 edge functions, 7 workers, 25+ screens). All code makes real backend calls. Nothing is stubbed. The blocker is that infrastructure hasn't been deployed — Supabase migrations aren't applied, edge functions aren't deployed, workers aren't deployed, and secrets aren't configured.

---

## Architecture

The app has 4 infrastructure layers that need to be brought online in order:

1. **Supabase Database** — PostgreSQL with 24+ migrations, RLS, triggers, seed data
2. **Supabase Edge Functions** — 22 Deno functions for AI, analytics, automations, integrations
3. **Cloudflare Workers** — 7 workers for tracking pixels, click tracking, QR/countdown rendering, uploads
4. **RevenueCat** — Subscription management with 4 tiers (Free/Pro/Business/Enterprise)

Each layer depends on the previous one. Database must exist before functions can query it. Functions must be deployed before the app can call them. Workers must be deployed before tracking works.

---

## Section 1: Supabase Database Setup

**Goal:** Remote Supabase project live with all tables, triggers, RLS policies, and seed data.

**Steps:**
1. Check if the Supabase project (`lhxabbyuwqdmpclboynv`) is reachable or paused — unpause if needed
2. Apply all 24+ migrations via `supabase db push` (or `supabase link` + `supabase db push`)
3. Verify the `handle_new_user()` trigger exists (auto-creates profiles on signup)
4. Verify RLS policies are active on all tables
5. Load seed data (5 starter templates)

**Success criteria:** Sign-up and sign-in work. User lands on signatures tab.

---

## Section 2: Supabase Edge Functions Deployment

**Goal:** Deploy all 22 edge functions.

**Secrets required:**
- `SUPABASE_SERVICE_ROLE_KEY` — from Supabase dashboard
- `ANTHROPIC_API_KEY` — for AI signature/banner/insights generation (Claude)
- `RESEND_API_KEY` — for test emails and digests
- `CRON_SECRET` — for scheduled function auth
- `WORKER_BASE_URL` — Cloudflare worker URL (`https://email-siggy.spencer-1d4.workers.dev`)
- `UPLOAD_SECRET` — shared secret for R2 uploads

**Steps:**
1. Set all secrets via `supabase secrets set`
2. Fix `compute-daily-agg` — uncomment the upsert so daily analytics persist
3. Deploy all functions via `supabase functions deploy`
4. Verify key functions respond

**Success criteria:** `generate-signature`, `enrich`, `analytics-summary`, `send-test-email` all return valid responses.

---

## Section 3: Cloudflare Workers Deployment

**Goal:** Deploy tracking and rendering workers.

**Steps:**
1. Set secret: `wrangler secret put SUPABASE_SERVICE_KEY`
2. Verify R2 bucket (`email-siggy-assets`) exists — create if not
3. Verify KV namespace exists
4. Deploy via `wrangler deploy`
5. Verify health endpoint at worker URL

**Success criteria:** `/health` returns 200. Pixel and click tracking endpoints respond.

---

## Section 4: RevenueCat + Monetization

**Goal:** Wire up subscription paywall.

**Steps:**
1. Create/verify RevenueCat project with 4 products (Free/Pro/Business/Enterprise)
2. Set `EXPO_PUBLIC_REVENUECAT_API_KEY` in `.env`
3. Configure App Store Connect products (or sandbox)
4. Verify paywall screen loads offerings

**Fallback:** If Apple Developer account isn't ready, skip — app falls back to free tier from Supabase profile. Come back to this when ready for App Store submission.

**Success criteria:** Paywall screen shows real offerings or gracefully defaults to free tier.

---

## Section 5: End-to-End Testing & Bug Fixes

**Goal:** Walk every critical flow and fix what breaks.

**Test flows (in order):**
1. Sign up → confirm email → sign in → lands on signatures tab
2. Create signature → add blocks in editor → save → preview HTML
3. Browse templates → apply one → verify it populates editor
4. Install signature → send test email → verify it arrives
5. Create banner → AI generation → assign to signature
6. Analytics dashboard → verify opens/clicks populate
7. Dynamic blocks → create QR code → verify worker renders it
8. Campaigns → create campaign → verify scheduling
9. Automations → enable a rule → trigger evaluation
10. Organization → invite member → verify membership
11. Settings → toggle preferences → sign out → sign back in

**Approach:** Fix-as-you-go. Each flow will surface issues; fix inline.

**Success criteria:** All 11 flows complete without errors.

---

## Section 6: Cron Jobs & Background Processes

**Goal:** Schedule recurring functions.

**Jobs to configure:**
| Function | Schedule | Purpose |
|----------|----------|---------|
| `compute-daily-agg` | Nightly | Aggregate analytics into daily stats |
| `evaluate-automations` | Daily | Run automation rules, create notifications |
| `execute-campaigns` | Hourly | Activate scheduled campaigns |
| `agent-daily-brief` | 8am daily | Generate agent briefing |
| `weekly-digest` | Friday | Send summary email/Slack |

**All functions are already implemented.** They need scheduling via Supabase dashboard cron or `pg_cron` extension.

**Success criteria:** Cron jobs fire on schedule and produce expected outputs.

---

## Known Bug to Fix

**`compute-daily-agg` edge function:** The database upsert is commented out (lines 68-76). Daily analytics aggregation queries data but never persists it. Uncomment the upsert and verify the `daily_signature_stats` table exists.

---

## Out of Scope (for now)

- CRM OAuth setup (HubSpot, Salesforce, Google) — requires third-party developer accounts
- CI/CD pipeline — no GitHub Actions yet
- App Store submission — requires Apple Developer account, screenshots, metadata
- Custom domain for workers — currently using `*.workers.dev`
