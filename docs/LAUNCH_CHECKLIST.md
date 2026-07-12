# Launch Checklist — v1 to App Store

> **Status as of this commit:** code is release-gate green. Everything below
> is **out-of-band setup** that only a human with vendor accounts can do.
> Walk it top to bottom; do not skip steps marked **REQUIRED**.

---

## What ships in v1

| Surface | Status | Notes |
|---|---|---|
| Signature editor (17 block types, 5 layouts) | ✅ Ships | Pure code; no external deps |
| 13 seeded templates | ✅ Ships | `lib/templates/seed-data.ts` |
| AI signature generation | ✅ Ships | Requires `ANTHROPIC_API_KEY` (Supabase secret) |
| Banner generation | ✅ Ships | Requires `GEMINI_API_KEY` + `WORKER_BASE_URL` + `UPLOAD_SECRET` |
| Banner copy generation | ✅ Ships | Requires `ANTHROPIC_API_KEY` |
| Dynamic blocks (QR, countdown, live) | ✅ Ships | Requires worker `BLOCK_CONFIGS` KV |
| Test email | ✅ Ships | Requires `RESEND_API_KEY` |
| Tracking (pixel + click) | ✅ Ships | Requires Cloudflare worker deployed |
| Analytics dashboard | ✅ Ships | Requires `SUPABASE_SERVICE_ROLE_KEY` on edge fns |
| Versions / rollback | ✅ Ships | Postgres-only |
| RevenueCat paywall | ✅ Ships, free-tier safe | Free tier works without RC; paid tiers need RC products |
| Sign in with Apple | ✅ Ships | Already configured in `app.json` |

## What is **flagged off** by default in v1

These compile, are gated by `lib/constants/features.ts`, and the routes
are unreachable via UI or deep link. To turn any of them on you must (a)
flip the corresponding `EXPO_PUBLIC_FEATURE_*` env var and (b) complete
the out-of-band setup listed in §3 below.

| Flag | Default | Code path | Why off |
|---|---|---|---|
| `crmIntegrations` | off | HubSpot, Salesforce | Vendor OAuth apps not registered |
| `calendarIntegration` | off | Google Calendar | OAuth consent screen not configured |
| `agent` | off | 8 agent screens, agent edge fns | Multi-step LLM orchestration unverified on device |
| `campaigns` | off | Campaign builder + scheduler cron | Untested with real send pipeline |
| `automations` | off | Trigger rules | Untested with real evaluator cron |
| `organizations` | off | Multi-tenant org / brand kit | RLS recursion path needs real-data verification |

---

## §1. Supabase project — REQUIRED

1. **Create or pick a Supabase project.** Note the project URL and anon
   key from Project Settings → API.
2. **Apply migrations.** From the project root:
   ```bash
   supabase link --project-ref <your-ref>
   supabase db push
   ```
   The 27 migrations under `supabase/migrations/` create every table,
   RLS policy, and RPC the app needs (`increment_link_clicks`,
   `increment_banner_impressions`, etc.).
3. **Set edge function secrets** (only for the v1 ship surface):
   ```bash
   supabase secrets set \
     ANTHROPIC_API_KEY=sk-ant-... \
     GEMINI_API_KEY=... \
     RESEND_API_KEY=re_... \
     WORKER_BASE_URL=https://<your-worker>.workers.dev \
     UPLOAD_SECRET=$(openssl rand -hex 32) \
     CRON_SECRET=$(openssl rand -hex 32) \
     COMPUTE_DAILY_AGG_SECRET=$(openssl rand -hex 32)
   ```
   `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`
   are auto-injected by Supabase.
4. **Deploy edge functions** (only the v1 ones):
   ```bash
   for fn in generate-signature send-test-email generate-banner \
             generate-banner-copy create-dynamic-block analytics-summary \
             compute-daily-agg list-signatures; do
     supabase functions deploy "$fn"
   done
   ```

## §2. Cloudflare Worker — REQUIRED

1. From `workers/`:
   ```bash
   cd workers
   npm install
   npx wrangler login
   ```
2. **Create R2 bucket and KV namespace** (these names are referenced from
   `workers/wrangler.toml` — the bucket binding is `ASSETS` with bucket
   name `email-siggy-assets`, and the KV binding is `BLOCK_CONFIGS`):
   ```bash
   npx wrangler r2 bucket create email-siggy-assets
   npx wrangler kv:namespace create BLOCK_CONFIGS
   ```
   If you create a new KV namespace, copy the returned `id` into
   `workers/wrangler.toml` (replacing the existing one).
3. **Set worker secrets**, matching the values you used in step §1.3:
   ```bash
   npx wrangler secret put SUPABASE_URL
   npx wrangler secret put SUPABASE_SERVICE_KEY  # service role, NOT anon
   npx wrangler secret put UPLOAD_SECRET         # MUST match Supabase secret
   ```
4. **Deploy:**
   ```bash
   npx wrangler deploy
   ```
   Note the deployed URL — that's your `EXPO_PUBLIC_CLOUDFLARE_WORKER_URL`
   for the app.

## §3. App build environment — REQUIRED

Copy `.env.example` to `.env` and fill in:

```bash
EXPO_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon-key>
EXPO_PUBLIC_CLOUDFLARE_WORKER_URL=https://<your-worker>.workers.dev
EXPO_PUBLIC_REVENUECAT_API_KEY=appl_<rc-public-ios-key>
```

The new `getConfigError()` guard at app boot will refuse to start the
auth flow if any of these are missing or still set to placeholders, and
will render a `ConfigErrorScreen` with remediation text instead.

For EAS builds, do not rely on local `.env` files or inline `env`
substitution in `eas.json`. The build profiles are bound to named EAS
environments (`development`, `preview`, `production`), so create the
client-readable values in EAS before building:

```bash
eas env:create --environment production --visibility sensitive \
  --name EXPO_PUBLIC_SUPABASE_URL --value https://<ref>.supabase.co
eas env:create --environment production --visibility sensitive \
  --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value <anon-key>
eas env:create --environment production --visibility sensitive \
  --name EXPO_PUBLIC_CLOUDFLARE_WORKER_URL --value https://<your-worker>.workers.dev
eas env:create --environment production --visibility sensitive \
  --name EXPO_PUBLIC_REVENUECAT_API_KEY --value appl_<rc-public-ios-key>
eas env:list --environment production
```

`EXPO_PUBLIC_*` values are bundled into the client app, so do not store
server secrets there. Use Supabase secrets for edge functions and
Cloudflare Worker secrets for worker-only values.

If you intend to enable any flagged feature, also set:

```bash
EXPO_PUBLIC_FEATURE_CRM=true
EXPO_PUBLIC_HUBSPOT_CLIENT_ID=<from hubspot dev app>
EXPO_PUBLIC_SALESFORCE_CLIENT_ID=<from sf connected app>
EXPO_PUBLIC_GOOGLE_CLIENT_ID=<from google cloud console>
```

…and complete the matching vendor setup below.

## §4. RevenueCat — REQUIRED for paid tiers (paywall is free-tier safe without it)

1. Create products in **App Store Connect** that match the plan tier IDs:
   `pro`, `business`, `enterprise`. Use **subscriptions**, monthly + annual.
2. In **RevenueCat dashboard**, create entitlements named `pro`, `business`,
   `enterprise` (must match the strings in `lib/services/revenuecat.ts`
   and `app/paywall/index.tsx`).
3. Attach packages with identifiers `pro`, `business`, `enterprise` to a
   single **Offering** marked Current.
4. Get the iOS public SDK key (`appl_…`) and put it in `EXPO_PUBLIC_REVENUECAT_API_KEY`.
5. Verify with a sandbox account: open the paywall, tap PRO, complete a
   sandbox purchase, confirm the plan store updates and the paywall
   shows `CURRENT PLAN`.

If you do not complete this step, the paywall still renders correctly
and the **Free** tier is selectable. Pro/Business/Enterprise tiers will
show "this plan cannot be purchased right now" and free-tier users still
get a usable app.

## §5. iOS App Store — REQUIRED

1. **Apple Developer account + bundle ID `com.emailsiggy.app`.** Create
   the App ID in the developer portal with Sign in with Apple capability.
2. **Provisioning profile** managed automatically via EAS:
   ```bash
   eas build --platform ios --profile production
   ```
3. **Privacy manifest** is now bundled automatically by the
   `scripts/with-privacy-manifest.js` config plugin. The source of truth
   is `assets/PrivacyInfo.xcprivacy`. **If you add a new SDK that uses a
   required-reason API, edit that file before submitting.**
4. **Export compliance** is now declared via:
   ```jsonc
   "ios": {
     "config": { "usesNonExemptEncryption": false },
     "infoPlist": { "ITSAppUsesNonExemptEncryption": false }
   }
   ```
   in `app.json`. TestFlight will accept builds without prompting.
5. **Privacy questionnaire** in App Store Connect — answer to match the
   manifest:
   - Email Address: **YES, linked to user, NOT used for tracking**, purpose:
     App Functionality
   - User ID: **YES, linked to user, NOT for tracking**, purpose: App
     Functionality
   - Product Interaction: **YES, linked to user, NOT for tracking**,
     purpose: Analytics + App Functionality

## §6. Optional — enable a flagged feature post-v1

Each gated feature has the same pattern:

1. Complete the vendor setup (see below).
2. Add the matching `EXPO_PUBLIC_*` env vars to your build env.
3. Flip the corresponding `EXPO_PUBLIC_FEATURE_*` flag.
4. Rebuild the app.
5. Walk the feature manually on a real device.

### HubSpot
1. https://developers.hubspot.com → Create app
2. Auth → set redirect URL to `emailsiggy://oauth-callback`
3. Scopes: `crm.objects.contacts.read`, `crm.objects.contacts.write`
4. Copy Client ID → `EXPO_PUBLIC_HUBSPOT_CLIENT_ID`
5. Copy Client Secret → `supabase secrets set HUBSPOT_CLIENT_SECRET=...`
6. Set `EXPO_PUBLIC_FEATURE_CRM=true` and rebuild

### Salesforce
1. Setup → App Manager → New Connected App
2. OAuth callback URL: `emailsiggy://oauth-callback`
3. Selected scopes: `api`, `refresh_token`
4. Copy Consumer Key → `EXPO_PUBLIC_SALESFORCE_CLIENT_ID`
5. Copy Consumer Secret → `supabase secrets set SALESFORCE_CLIENT_SECRET=...`
6. Set `EXPO_PUBLIC_FEATURE_CRM=true` and rebuild

### Google Calendar
1. https://console.cloud.google.com → APIs & Services → Credentials
2. Configure OAuth consent screen (External, Calendar.readonly scope)
3. Create OAuth client ID → iOS → bundle id `com.emailsiggy.app`
4. Copy Client ID → `EXPO_PUBLIC_GOOGLE_CLIENT_ID`
5. Copy Client Secret → `supabase secrets set GOOGLE_CLIENT_SECRET=...`
6. Set `EXPO_PUBLIC_FEATURE_CALENDAR=true` and rebuild

---

## §7. Pre-flight verification — REQUIRED

Run from the project root **before every TestFlight upload**:

```bash
npm run verify
```

This is a one-shot composite that runs `typecheck:all` (root + workers/),
`lint`, and the full Jest suite. All three must be green. The release
gate test (`__tests__/release-gate.test.ts`) is the one that catches:

- Missing or placeholder Supabase env vars
- OAuth URLs containing `{{...}}` placeholders
- Templates that fail to render or contain placeholder strings
- Tracking links that don't get rewritten to the worker
- Any source file under `lib/` containing a `{{ENV_VAR}}` mustache placeholder

To verify the worker independently before deploying:

```bash
cd workers
npm ci
npm run typecheck
npx wrangler deploy --dry-run --outdir dist
```

The dry-run resolves every binding declared in `wrangler.toml` (R2,
KV, vars) and produces the bundle that would ship to Cloudflare,
without actually deploying. If any binding is unresolved, fix it
before running `npx wrangler deploy` for real.

If any of those fail, the previous "everything is fine" lie has returned.
Fix it before shipping.

## §8. Known limitations to disclose in App Store description

These are not bugs, but they are real things a user might run into:

- **Banner generation depends on Gemini availability.** If Gemini rate-limits,
  the user sees an inline error toast and the banner is not created.
- **AI signature generation depends on Anthropic Claude.** Same.
- **Test email requires a verified Resend domain.** Until verified, the
  test email goes to the developer fallback inbox.
- **Tracking pixel may be blocked by some email clients** (Apple Mail
  Privacy Protection in particular). Click tracking still works because
  it's user-initiated.
- **Browser extension is a separate ship.** It is *not* part of the iOS
  app submission. Submit it separately to the Chrome Web Store and
  Mozilla Add-ons.

---

## Audit log of what was verified in code

- Every shipped edge function calls `getRequiredEnv` and throws
  `MissingEnvError` with a 500 + `MISSING_ENV` code if a secret is
  missing. No mocks, no TODOs.
- Every shipped worker route calls `requireEnvValues` and refuses with
  500 + `MISSING_ENV` if its bindings are unset.
- The OAuth URL builder is now isolated in `lib/integrations/oauth-urls.ts`
  with 18 dedicated tests, including 3 explicit regression assertions
  that the URL never contains `{{...}}` placeholders.
- All 13 seeded templates round-trip through the HTML generator with
  tracking enabled and produce well-formed worker URLs (verified by the
  release gate, one assertion per template).
- A regression sentinel walks the entire `lib/` tree on every test run
  and fails the build if any source file contains a `{{ENV_VAR}}`-style
  mustache placeholder. This is the test that would have caught the
  original OAuth lie.
