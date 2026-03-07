# Full Product Fix: Every Feature Working to App Store

**Date:** 2026-03-03
**Goal:** Fix every broken feature, implement every stub, ship to App Store.

---

## Current State (Honest)

**Works:** Auth, signature CRUD, HTML gen, clipboard, versions, templates, QR/countdown, onboarding, A/B testing, CSV/PDF export.

**Broken:** Edge functions not deployed, RLS blocks org_members INSERT, campaign date input is raw ISO text, hardcoded colors, worker missing service key.

**Fake/Stub:** Paywall (1-sec timeout), integrations (no OAuth, missing edge function), campaign execution (nothing runs them), profile (no edit screen), settings (just a nav menu), weekly digest (nothing triggers it), notifications (only automations create them).

---

## Phase A: Infrastructure (Deploy & Fix Backend)

### A1: Deploy Edge Functions
Deploy all 8 edge functions to Supabase. User runs:
```
supabase functions deploy analytics-summary
supabase functions deploy create-dynamic-block
supabase functions deploy enrich
supabase functions deploy evaluate-automations
supabase functions deploy generate-banner
supabase functions deploy resolve-ab-winner
supabase functions deploy send-test-email
supabase functions deploy weekly-digest
```

### A2: Set Supabase Secrets
```
supabase secrets set GEMINI_API_KEY=<key>
supabase secrets set WORKER_BASE_URL=https://email-siggy.spencer-1d4.workers.dev
supabase secrets set UPLOAD_SECRET=<generate-strong-secret>
supabase secrets set RESEND_API_KEY=<resend-key>
```

### A3: Set Worker Secrets
```
cd workers && wrangler secret put SUPABASE_SERVICE_KEY
cd workers && wrangler secret put UPLOAD_SECRET
```

### A4: Fix RLS Policies
New migration: Split `org_members` FOR ALL into per-operation policies:
- SELECT: any org member can view
- INSERT: owner/admin can add members
- UPDATE: owner/admin can change roles
- DELETE: owner/admin can remove members

Also add: When user creates org, auto-insert themselves as owner in org_members (DB trigger).

### A5: Fix Duplicate Migrations
Consolidate redundant signatures/versions migrations. Ensure clean `supabase db push`.

---

## Phase B: UI/UX Polish

### B1: Theme Consistency
- Extract all hardcoded hex values (#64748B, #94A3B8, #E2E8F0, #F8FAFC, #16A34A) into theme.ts
- Replace every hardcoded color reference across all 40+ screens
- Add semantic color names: textSecondary, textTertiary, border, surfaceLight, success, warning

### B2: Typography & Fonts
- Load Inter font family (or SF Pro Display via system) for professional appearance
- Define consistent type scale: display, heading, title, body, caption, label
- Replace mixed fontWeight (600/700) with named variants

### B3: Campaign Date Picker
- Replace ISO string TextInput with `@react-native-community/datetimepicker`
- Show native iOS date/time picker for schedule configuration

### B4: Onboarding Polish
- Replace emoji icons with Material Community Icons (consistent with rest of app)
- Consider adding illustration images

### B5: Splash Screen
- Match splash background to app theme (dark or branded)

---

## Phase C: Missing Features

### C1: Profile Editing Screen
New screen: `app/profile/index.tsx`
- Edit: display name, company, title, avatar
- Avatar upload to Supabase Storage
- Save updates to `profiles` table
- Link from Settings screen

### C2: Real Settings
Expand settings screen with:
- Profile link (→ C1)
- Notification preferences (email digest on/off, automation alerts on/off)
- Theme preference (light/dark — store in AsyncStorage)
- Account: change password, delete account
- About: version, licenses, support link

### C3: Paywall with RevenueCat
- Install `react-native-purchases` (RevenueCat SDK)
- Configure 4 products in App Store Connect: free, pro ($9.99/mo), business ($24.99/mo), enterprise ($49.99/mo)
- Configure same products in RevenueCat dashboard
- Replace setTimeout stub with real purchase flow:
  1. `Purchases.getOfferings()` → display products with real prices
  2. `Purchases.purchasePackage(pkg)` → Apple IAP sheet
  3. On success: update `profiles.plan` via edge function webhook
  4. Restore purchases on app launch
- New edge function: `webhook-revenuecat` — receives RevenueCat webhooks, updates plan in DB

### C4: Campaign Execution Engine
- New edge function: `execute-campaigns`
  - Queries active campaigns where schedule matches current time
  - For `one_time`: execute once, mark completed
  - For `recurring`: check schedule rules (day of week, time)
  - For `rotating`: cycle through content options
  - Creates notifications when campaigns fire
- Trigger via Supabase pg_cron (hourly or per-minute)
- New migration adding the cron job

### C5: Integrations (Real, Phase 1)
Implement 3 real integrations for v1:
1. **Slack** — webhook URL input, send signature preview to channel
2. **Google Analytics** — GA4 measurement ID, fire events from worker
3. **Custom Webhook** — POST to user-defined URL on events

New edge function: `test-integration` (currently missing)
- Validates webhook URL reachability
- Tests API key validity
- Returns success/failure with message

### C6: Notification Expansion
- Campaign execution creates notifications
- Integration test results create notifications
- Plan upgrade/downgrade creates notifications
- Weekly digest summary creates notification

### C7: Weekly Digest Trigger
- New pg_cron job: call `weekly-digest` edge function every Monday 8am
- Or: Supabase scheduled function

---

## Phase D: Production & App Store

### D1: EAS Build Configuration
- Configure `eas.json` with development, preview, production profiles
- Set up code signing with Apple Developer Account
- Configure app bundle identifier

### D2: App Store Assets
- App icon (1024x1024)
- Screenshots for iPhone 6.7" and 6.1" (required)
- App description, keywords, category
- Privacy policy URL (required)

### D3: Production Build & Submit
- `eas build --platform ios --profile production`
- `eas submit --platform ios`
- Handle App Store review feedback

---

## Architecture Decisions

| Decision | Choice | Reasoning |
|---|---|---|
| Payments | RevenueCat + Apple IAP | Apple requires IAP for digital subscriptions. RevenueCat handles receipt validation. |
| Email | Resend | User chose it. Free tier sufficient for test emails. |
| Campaign scheduler | pg_cron in Supabase | Already have the extension enabled. No extra infra. |
| Integrations v1 | Slack + GA4 + Custom Webhook | Highest value, simplest to implement. Real OAuth deferred to v2. |
| Fonts | Inter via expo-font | Professional, free, widely used. |

---

## Success Criteria

Every screen loads without errors. Every button does something real. Every feature either works or is clearly gated behind a plan upgrade. The app passes App Store review on first submission.
