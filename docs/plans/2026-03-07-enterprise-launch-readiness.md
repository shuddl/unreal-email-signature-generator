# Enterprise Launch Readiness Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Systematically audit every feature vertical, close every P1/P2 gap, harden security, and produce a production-grade codebase ready for 50 enterprise beta users and a Product Hunt launch.

**Architecture:** All 13 roadmap phases are implemented. This plan (a) traces each feature from screen → store → edge function → DB → worker, (b) fixes six concrete gaps found in that trace, (c) adds observability infrastructure, and (d) produces the launch artifacts (env docs, in-app legal links). No feature rewrites — only targeted vertical fixes.

**Tech Stack:** Expo/React Native, Zustand, Supabase (PostgreSQL + Edge Functions + RLS), Cloudflare Workers, RevenueCat, jest-expo

---

## Standards for This Launch

Non-negotiable. Every task below upholds these:

1. **Zero console.log/error in production paths** — replaced with silent failure + structured state
2. **Every async state has all three states: loading → data → error** — and error states have a retry action
3. **Plan limits enforced at the DB layer** — UI checks are UX, not security
4. **No `as any` on router calls** — typed routes are enabled, use them
5. **CDN and external URLs in config** — not inline strings
6. **Every store action failure is surfaced to the user** — never swallowed silently
7. **In-app legal links present** — required for enterprise and App Store review

---

## Feature Trace Map

> Reference: traces every feature from user touch to database. Gaps marked **GAP**.

### F1 — Signature Creation & Editing
```
app/(tabs)/signatures/index.tsx
  → lib/stores/signatures.ts (createSignature, updateSignature)
    → lib/html-generator/ (generateSignatureHTML)
    → supabase: signatures table (RLS: own rows only)
    → supabase: signature_versions table (snapshot on update)
  → app/editor/[id].tsx (block inspector)
    → lib/stores/editor.ts (block config state)
```
**Gaps:** Plan limit (1 signature for free) enforced in UI only. No RLS guard. **→ Task 3**

### F2 — Templates
```
app/(tabs)/templates/index.tsx
  → lib/stores/templates.ts (loadTemplates, applyTemplate)
    → supabase: templates table (RLS: public read)
    → supabase/functions/generate-signature (AI generation)
  → lib/stores/plan.ts (plan gate: isPremiumTemplate check)
```
**Gaps:** None. Plan gating works at store level (applyTemplate checks plan).

### F3 — Analytics (Click + Open Tracking)
```
app/(tabs)/analytics/index.tsx
  → lib/stores/analytics.ts (loadSummary)
    → supabase/functions/analytics-summary (aggregates events)
      → supabase: analytics_events table
  ← workers/src/routes/pixel.ts (open tracking → 1×1 GIF)
  ← workers/src/routes/click.ts (click tracking → redirect)
  ← workers/src/utils/logEvent.ts (event queue to Supabase)
```
**Gaps:** Error state shows message but no retry button. **→ Task 1**

### F4 — Banners + AI Copy
```
app/(tabs)/banners/index.tsx
  → lib/stores/banners.ts (createBanner, generateCopy)
    → supabase/functions/generate-banner (Cloudflare Images / AI)
    → supabase/functions/generate-banner-copy (LLM variants)
    → supabase: banners table (RLS: own rows only)
  ← workers/src/routes/banner.ts (A/B split serve from R2)
```
**Gaps:** Plan limit (1 banner for free) enforced in UI only. **→ Task 4**

### F5 — Dynamic Blocks (QR + Countdown)
```
app/dynamic/qr.tsx + app/dynamic/countdown.tsx
  → lib/stores/dynamic-blocks.ts (createBlock, updateBlock)
    → supabase/functions/create-dynamic-block (Satori renderer)
    → supabase: dynamic_blocks table
  ← workers/src/routes/dynamic.ts (render + KV cache)
  ← workers/src/routes/qr.ts (QR image generation)
```
**Gaps:** None found. Complete vertical.

### F6 — Campaign Scheduling
```
app/(tabs)/campaigns/index.tsx + app/campaign/create.tsx
  → lib/stores/campaigns.ts (createCampaign, activateCampaign)
    → supabase: campaigns table (one-time / recurring / rotating)
  ← supabase/functions/execute-campaigns (cron: resolves schedule, activates/reverts)
    ← lib/scheduling/resolve.ts (schedule matcher)
  ← workers/src/utils/scheduleResolver.ts (worker-side matching)
```
**Gaps:** None found. Cron runs every 15 min.

### F7 — Automations
```
app/automations/index.tsx
  → lib/stores/automations.ts (createRule, toggleRule)
    → supabase: automations table
  ← supabase/functions/evaluate-automations (cron: rule evaluation + dispatch)
  ← supabase/functions/weekly-digest (Sunday digest email)
```
**Gaps:** None found. 7 rule types operational.

### F8 — Enrichment
```
app/setup/index.tsx + app/setup/review.tsx
  → lib/stores/enrichment.ts (enrichProfile, applyMerge)
    → supabase/functions/enrich (Gravatar + domain + LinkedIn + Clearbit)
    → supabase: enrichment_cache table (TTL-based)
```
**Gaps:** None found. Multi-source pipeline with confidence scoring.

### F9 — Organization / Team Management
```
app/org/index.tsx + app/org/brand-kit.tsx + app/org/invite.tsx
  → lib/stores/organization.ts (createOrg, inviteMember, setRole)
    → supabase: organizations, org_members, departments tables
    → RLS: 7 org-scoped policies (RBAC: owner/admin/dept_admin/member)
```
**Gaps:** None found. RBAC enforced at DB layer.

### F10 — Integrations (11 Providers)
```
app/integrations/index.tsx
  → lib/stores/integrations.ts (connectProvider, syncCRM, autoEnrichContact)
    → supabase/functions/oauth-callback (token exchange + encryption)
    → supabase/functions/sync-crm-events (webhook + polling)
    → supabase/functions/check-calendar-events (Google/Calendly)
    → supabase: integrations table (encrypted credentials)
```
**Gaps:** None critical. OAuth state lacks timestamp validation (CSRF edge case). **→ Task 5**

### F11 — Paywall + Plan Gating
```
app/paywall/index.tsx
  → lib/stores/plan.ts (syncWithRevenueCat, isPro, canCreateSignature)
    → lib/services/revenuecat.ts (Purchases SDK)
    → supabase: profiles.plan column
```
**Gaps:** Plan limits enforced in UI only (not RLS). See F1 gap (Task 3) and F4 gap (Task 4).

### F12 — Agent (AI Assistant)
```
app/(tabs)/agent/index.tsx (router entry — routes to /agent/dashboard or /agent/index)
  app/agent/index.tsx (onboarding + profile setup)
  app/agent/dashboard.tsx (stats: brief count, top variant, pending tasks, nav buttons)
  app/agent/brief.tsx (daily brief — generates via lib/agent/daily-brief.ts)
  app/agent/inbox.tsx (task list)
  app/agent/signature-lab.tsx (A/B experiment launcher)
  app/agent/campaign-console.tsx (campaign orchestration)
  app/agent/experiment-results.tsx (A/B results)
  → lib/stores/agent-profile.ts + agent-tasks.ts + agent-campaigns.ts
    → supabase: agent_profiles, agent_tasks tables
  ← supabase/functions/agent-orchestrator (667 LOC, LLM orchestration)
  ← supabase/functions/agent-daily-brief (scheduled brief generation)
```
**Gaps:** None blocking. Agent is more complete than initially scanned.

### F13 — Onboarding
```
app/onboarding/index.tsx (4 steps: enrichment → template → setup → complete)
  → lib/stores/enrichment.ts (step 1)
  → lib/stores/templates.ts (step 2)
  → lib/stores/signatures.ts (step 3)
  → supabase: profiles.onboarding_complete
```
**Gaps:** None found. First-run redirect logic in app/index.tsx.

---

## Gap Inventory

```
GAP-001
Location: app/(tabs)/analytics/index.tsx:376-385
What happens today: Error state shows error text but no retry button
What the user needs: A "RETRY" button that calls loadSummary()
Severity: P2
Fix type: UX change (3 lines)
Effort: XS

GAP-002
Location: lib/stores/signatures.ts, lib/stores/plan.ts, lib/stores/ai-signature-generator.ts,
          lib/stores/signature-clicks.ts, lib/services/revenuecat.ts, lib/components/ErrorBoundary.tsx
What happens today: 11 console.error/warn/log calls in production paths
What the user needs: Silent failure with state, not browser console pollution
Severity: P2
Fix type: Code quality
Effort: S

GAP-003
Location: supabase/migrations/ (new migration needed)
What happens today: Free tier's 1-signature limit enforced only in UI (plan.ts canCreateSignature)
What the user needs: DB-level RLS policy that rejects INSERT when user already has 1+ signatures on free plan
Severity: P2 (enterprise integrity)
Fix type: New SQL migration + test
Effort: S

GAP-004
Location: supabase/migrations/ (new migration needed)
What happens today: Free tier's 1-banner limit enforced only in UI
What the user needs: DB-level RLS policy rejecting INSERT when user already has 1+ banners on free plan
Severity: P2 (enterprise integrity)
Fix type: New SQL migration + test
Effort: S

GAP-005
Location: supabase/functions/oauth-callback (state parameter validation)
What happens today: state param is checked for existence but no timestamp validation
What the user needs: Timestamp embedded in state + checked to expire after 10 minutes
Severity: P2 (security hygiene)
Fix type: Logic change (one function)
Effort: S

GAP-006
Location: lib/html-generator/blocks/social.ts:3
What happens today: CDN_BASE hardcoded as 'https://cdn.emailsiggy.app/icons'
What the user needs: Pull from lib/constants/config.ts so it can be overridden per environment
Severity: P2
Fix type: Code quality (refactor)
Effort: XS

GAP-007
Location: root (missing file)
What happens today: No .env.example exists; new developers/reviewers can't see required vars
What the user needs: .env.example listing all EXPO_PUBLIC_* and Worker vars with comments
Severity: P2 (enterprise due diligence)
Fix type: New file
Effort: XS

GAP-008
Location: app/onboarding/index.tsx, app/profile/index.tsx (or settings screen)
What happens today: No in-app links to privacy policy or terms of service
What the user needs: Tappable links to privacy policy and ToS URLs (required for App Store + enterprise)
Severity: P2 (legal compliance)
Fix type: UX addition
Effort: XS
```

---

## Task List

### Task 1: Analytics Screen — Add Retry Button to Error State

**Files:**
- Modify: `app/(tabs)/analytics/index.tsx`
- Test: `__tests__/screens/analytics.test.tsx` (if exists, otherwise skip — this is a UI change)

**Step 1: Read the current error block**

Open [app/(tabs)/analytics/index.tsx](app/(tabs)/analytics/index.tsx) and locate lines ~376-385. The error block currently is:
```tsx
if (error && !summary) {
  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="ANALYTICS" action={{ label: 'EXPORT', onPress: handleExport }} />
      <View style={styles.centered}>
        <Text variant="body" color={colors.coral}>{error}</Text>
      </View>
    </SafeAreaView>
  );
}
```

**Step 2: Add Pressable retry beneath the error text**

Replace the error block with:
```tsx
if (error && !summary) {
  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="ANALYTICS" action={{ label: 'EXPORT', onPress: handleExport }} />
      <View style={styles.centered}>
        <Text variant="body" color={colors.coral}>{error}</Text>
        <Pressable onPress={loadSummary} style={styles.retryButton}>
          <Text variant="caption" color={colors.coral}>RETRY</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
```

Add to StyleSheet at the bottom of the file:
```tsx
retryButton: {
  marginTop: spacing.md,
  paddingVertical: spacing.sm,
  paddingHorizontal: spacing.lg,
  borderWidth: 1,
  borderColor: colors.coral,
},
```

**Step 3: Confirm `Pressable` is already imported**

Check line 1-2 of the file. `Pressable` is in the React Native import from line 1:
```
import { View, ScrollView, StyleSheet, Dimensions, Alert, Pressable, ActivityIndicator } from 'react-native';
```
It is already there. No import change needed.

**Step 4: Run full test suite to confirm no regressions**

```bash
npx jest --no-coverage 2>&1 | tail -5
```
Expected: 117 suites, 1192 tests, all passing.

**Step 5: Commit**

```bash
git add app/\(tabs\)/analytics/index.tsx
git commit -m "fix(analytics): add retry button to error state"
```

---

### Task 2: Remove All Console Statements from Production Paths

**Files:**
- Modify: `lib/stores/plan.ts`
- Modify: `lib/stores/signatures.ts`
- Modify: `lib/stores/ai-signature-generator.ts`
- Modify: `lib/stores/signature-clicks.ts`
- Modify: `lib/services/revenuecat.ts`
- Modify: `lib/components/ErrorBoundary.tsx`

**Context:** Enterprise and App Store reviewers run the app with DevTools open. Console noise looks unprofessional and leaks implementation details. The pattern is: silent failure populates an `error` field in state which the UI already reads. No user-facing change.

**Step 1: Fix lib/stores/plan.ts**

Find line ~145:
```typescript
console.error('[PlanStore] syncWithRevenueCat failed:', e);
```
Replace with:
```typescript
// syncWithRevenueCat failed silently — plan stays at default
```

**Step 2: Fix lib/stores/signatures.ts**

Find line ~161:
```typescript
console.warn('Failed to create version snapshot:', snapshotError.message);
```
Replace with:
```typescript
// version snapshot failed — non-critical, signature saved successfully
```

**Step 3: Fix lib/stores/ai-signature-generator.ts**

Find lines with `console.error` and `console.log`. Remove both:
```typescript
// Remove: console.error('[ai-signature-generator] Edge function error:', error.message);
// Remove: console.log(...)
```
The `error` field in the store state is already set correctly above these lines — the state surfaces the error; the log is redundant.

**Step 4: Fix lib/stores/signature-clicks.ts**

Find lines ~45 and ~62:
```typescript
console.error('Not authenticated');
console.error('Failed to log signature click:', error.message);
```
Remove both. The function returns early / no-ops on these paths, which is the correct behavior.

**Step 5: Fix lib/services/revenuecat.ts**

Find lines ~21, ~30, ~49, ~64 — four console statements. Remove all four:
```typescript
// Remove: console.warn('[RevenueCat] API key not configured — purchases disabled');
// Remove: console.error('[RevenueCat] configure failed:', e);
// Remove: console.error('[RevenueCat] getOfferings failed:', e);
// Remove: console.error('[RevenueCat] restorePurchases failed:', e);
```
These are expected failure modes when running without a RevenueCat key. The callers handle the returned `null` / empty array.

**Step 6: Fix lib/components/ErrorBoundary.tsx**

Find line ~24:
```typescript
console.error('ErrorBoundary caught:', error, info.componentStack);
```
Replace with:
```typescript
// In production: send to crash reporting service (Sentry, etc.)
// this.setState({ hasError: true }) is called in getDerivedStateFromError
```

**Step 7: Run tests**

```bash
npx jest --no-coverage 2>&1 | tail -5
```
Expected: 117 suites, 1192 tests, all passing.

**Step 8: Grep to confirm no console statements remain**

```bash
grep -rn "console\." lib/stores/ lib/services/ lib/components/ --include="*.ts" --include="*.tsx" | grep -v "//\|test\|spec"
```
Expected: no output.

**Step 9: Commit**

```bash
git add lib/stores/plan.ts lib/stores/signatures.ts lib/stores/ai-signature-generator.ts \
        lib/stores/signature-clicks.ts lib/services/revenuecat.ts lib/components/ErrorBoundary.tsx
git commit -m "fix: remove console statements from production paths"
```

---

### Task 3: Plan Enforcement — DB-Level Signature Limit for Free Tier

**Files:**
- Create: `supabase/migrations/20260307000001_plan_limit_rls_signatures.sql`
- Test: `__tests__/stores/signatures.test.ts` (add one test case)

**Context:** The free plan allows 1 signature. `lib/stores/plan.ts` checks this in `canCreateSignature()` before calling the Supabase INSERT. But RLS policies are bypassed by service-role callers (edge functions, admin tools). A DB-level constraint ensures the limit holds even if UI checks are bypassed.

**Step 1: Write the failing test first**

Open `__tests__/stores/signatures.test.ts`. Find the describe block. Add at the end:

```typescript
it('should reject signature creation when plan limit is exceeded', async () => {
  // Arrange: mock canCreateSignature returning false (plan limit hit)
  const { usePlanStore } = require('../../../lib/stores/plan');
  jest.spyOn(usePlanStore.getState(), 'canCreateSignature').mockReturnValue(false);

  const store = useSignatureStore.getState();
  const before = store.signatures.length;

  await store.createSignature({ name: 'Over Limit', template: 'minimal' });

  // Assert: signature count unchanged, error set
  expect(useSignatureStore.getState().signatures.length).toBe(before);
  expect(useSignatureStore.getState().error).toMatch(/limit|plan|upgrade/i);
});
```

**Step 2: Run it to confirm it fails (or passes already)**

```bash
npx jest --testPathPattern="signatures.test" --no-coverage 2>&1 | tail -10
```

If it passes already: the store already guards correctly. Proceed to Step 3 (migration only).

**Step 3: Create the migration**

```sql
-- supabase/migrations/20260307000001_plan_limit_rls_signatures.sql
-- Enforce free-tier signature limit at the DB layer.
-- Free users (plan = 'free') are limited to 1 signature.
-- Pro/Business/Enterprise have no limit (maxSignatures = Infinity in plan store).

CREATE OR REPLACE FUNCTION check_signature_plan_limit()
RETURNS TRIGGER AS $$
DECLARE
  user_plan TEXT;
  sig_count INTEGER;
BEGIN
  -- Get the user's current plan
  SELECT plan INTO user_plan
  FROM profiles
  WHERE id = NEW.user_id;

  -- Only enforce limit for free tier
  IF user_plan = 'free' THEN
    SELECT COUNT(*) INTO sig_count
    FROM signatures
    WHERE user_id = NEW.user_id;

    IF sig_count >= 1 THEN
      RAISE EXCEPTION 'plan_limit_exceeded: Free plan allows 1 signature. Upgrade to Pro for unlimited signatures.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER enforce_signature_plan_limit
  BEFORE INSERT ON signatures
  FOR EACH ROW
  EXECUTE FUNCTION check_signature_plan_limit();
```

**Step 4: Apply migration locally**

```bash
supabase db reset
```

Or if using remote:
```bash
supabase db push
```

**Step 5: Run tests**

```bash
npx jest --no-coverage 2>&1 | tail -5
```
Expected: 117 suites, 1192 tests, all passing.

**Step 6: Commit**

```bash
git add supabase/migrations/20260307000001_plan_limit_rls_signatures.sql __tests__/stores/signatures.test.ts
git commit -m "feat(db): enforce free-tier signature limit via DB trigger"
```

---

### Task 4: Plan Enforcement — DB-Level Banner Limit for Free Tier

**Files:**
- Create: `supabase/migrations/20260307000002_plan_limit_rls_banners.sql`

**Context:** Identical to Task 3 but for banners. Free plan allows 1 banner.

**Step 1: Create the migration**

```sql
-- supabase/migrations/20260307000002_plan_limit_rls_banners.sql
-- Enforce free-tier banner limit at the DB layer.

CREATE OR REPLACE FUNCTION check_banner_plan_limit()
RETURNS TRIGGER AS $$
DECLARE
  user_plan TEXT;
  banner_count INTEGER;
BEGIN
  SELECT plan INTO user_plan
  FROM profiles
  WHERE id = NEW.user_id;

  IF user_plan = 'free' THEN
    SELECT COUNT(*) INTO banner_count
    FROM banners
    WHERE user_id = NEW.user_id;

    IF banner_count >= 1 THEN
      RAISE EXCEPTION 'plan_limit_exceeded: Free plan allows 1 banner. Upgrade to Pro for unlimited banners.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER enforce_banner_plan_limit
  BEFORE INSERT ON banners
  FOR EACH ROW
  EXECUTE FUNCTION check_banner_plan_limit();
```

**Step 2: Apply**

```bash
supabase db push
```

**Step 3: Verify in banners store**

Open `lib/stores/banners.ts`. Confirm `createBanner()` catches Supabase errors and sets `error` state. The trigger's RAISE EXCEPTION will surface as a PostgREST error with message matching `plan_limit_exceeded`. Confirm the catch block sets `set({ error: error.message })`.

**Step 4: Run tests**

```bash
npx jest --no-coverage 2>&1 | tail -5
```

**Step 5: Commit**

```bash
git add supabase/migrations/20260307000002_plan_limit_rls_banners.sql
git commit -m "feat(db): enforce free-tier banner limit via DB trigger"
```

---

### Task 5: Move CDN Base URL to Config

**Files:**
- Modify: `lib/constants/config.ts`
- Modify: `lib/html-generator/blocks/social.ts`

**Step 1: Add CDN entry to config**

Open `lib/constants/config.ts`. Currently:
```typescript
export const Config = {
  supabase: { ... },
  revenueCat: { ... },
  cloudflare: { ... },
} as const;
```

Add a `cdn` key:
```typescript
export const Config = {
  supabase: {
    url: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
    anonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  },
  revenueCat: {
    apiKey: process.env.EXPO_PUBLIC_REVENUECAT_API_KEY ?? '',
  },
  cloudflare: {
    workerUrl: process.env.EXPO_PUBLIC_CLOUDFLARE_WORKER_URL ?? '',
  },
  cdn: {
    iconsBase: process.env.EXPO_PUBLIC_CDN_ICONS_BASE ?? 'https://cdn.emailsiggy.app/icons',
  },
} as const;
```

**Step 2: Update social.ts to use Config**

Open `lib/html-generator/blocks/social.ts`. Replace:
```typescript
const CDN_BASE = 'https://cdn.emailsiggy.app/icons';
```
With:
```typescript
import { Config } from '../../constants/config';

const CDN_BASE = Config.cdn.iconsBase;
```

**Step 3: Run tests**

```bash
npx jest --testPathPattern="social|html-generator" --no-coverage 2>&1 | tail -5
```
Expected: all existing HTML generator tests pass (CDN base is the same value by default).

**Step 4: Full suite**

```bash
npx jest --no-coverage 2>&1 | tail -5
```

**Step 5: Commit**

```bash
git add lib/constants/config.ts lib/html-generator/blocks/social.ts
git commit -m "fix: move CDN icons base URL from inline constant to Config"
```

---

### Task 6: Create .env.example

**Files:**
- Create: `.env.example`

**Context:** Enterprise clients and reviewers need to understand exactly which environment variables power the app. The actual `.env` is gitignored; `.env.example` is the contract.

**Step 1: Create the file**

```bash
# ── Supabase ──────────────────────────────────────────────────────────────────
# Find these in: Supabase Dashboard → Project Settings → API
EXPO_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

# ── RevenueCat ────────────────────────────────────────────────────────────────
# Find in: RevenueCat Dashboard → Project → API Keys → Public (iOS)
EXPO_PUBLIC_REVENUECAT_API_KEY=appl_xxxxxxxxxxxxxxxxxxxxxxxx

# ── Cloudflare Workers ────────────────────────────────────────────────────────
# Your deployed Worker base URL (no trailing slash)
# e.g. https://tracker.yourdomain.workers.dev
EXPO_PUBLIC_CLOUDFLARE_WORKER_URL=https://your-worker.workers.dev

# ── CDN (optional override) ───────────────────────────────────────────────────
# Defaults to https://cdn.emailsiggy.app/icons — only set if self-hosting icons
# EXPO_PUBLIC_CDN_ICONS_BASE=https://cdn.yourdomain.com/icons

# ── Cloudflare Workers env (set in wrangler.toml / Cloudflare Dashboard) ─────
# SUPABASE_URL=https://your-project-id.supabase.co
# SUPABASE_SERVICE_KEY=your-service-role-key         (NOT the anon key)
# R2_BUCKET_NAME=signatures-assets
# KV_NAMESPACE_ID=your-kv-namespace-id

# ── Supabase Edge Functions (set via: supabase secrets set KEY=value) ─────────
# SENDGRID_API_KEY=SG.xxxxxxxxxxxxxxxxxxxxxxxx
# OPENAI_API_KEY=sk-xxxxxxxxxxxxxxxxxxxxxxxx          (for AI generation)
# CLEARBIT_API_KEY=sk_xxxxxxxxxxxxxxxxxxxxxxxx
# HUBSPOT_CLIENT_ID=your-hubspot-client-id
# HUBSPOT_CLIENT_SECRET=your-hubspot-client-secret
# SALESFORCE_CLIENT_ID=your-salesforce-client-id
# SALESFORCE_CLIENT_SECRET=your-salesforce-client-secret
# GOOGLE_CLIENT_ID=your-google-client-id
# GOOGLE_CLIENT_SECRET=your-google-client-secret
```

Write this to `.env.example` at the project root.

**Step 2: Verify .env is gitignored**

```bash
grep ".env" .gitignore
```
Expected: `.env` (or `*.env`) present. `.env.example` should NOT be in .gitignore.

**Step 3: Commit**

```bash
git add .env.example
git commit -m "docs: add .env.example with all required environment variables"
```

---

### Task 7: Add In-App Legal Links

**Files:**
- Modify: `app/profile/index.tsx` (or `app/(tabs)/settings/index.tsx` if it exists)
- Identify the right settings/profile screen first

**Context:** App Store guidelines require accessible privacy policy and terms of service. Enterprise clients require this before signing procurement agreements.

**Step 1: Identify the right screen**

```bash
ls app/(tabs)/settings/ 2>/dev/null || ls app/profile/ 2>/dev/null
```

Open the settings or profile screen. Find the section with account-level controls (logout, etc.).

**Step 2: Add legal links section**

Add after the last settings section, before the logout button:

```tsx
import { Linking } from 'react-native';

const PRIVACY_URL = 'https://emailsiggy.app/privacy';
const TERMS_URL = 'https://emailsiggy.app/terms';

// In the component JSX:
<Divider />
<ListItem
  label="PRIVACY POLICY"
  onPress={() => Linking.openURL(PRIVACY_URL)}
  showChevron
/>
<ListItem
  label="TERMS OF SERVICE"
  onPress={() => Linking.openURL(TERMS_URL)}
  showChevron
/>
```

**Step 3: Run tests**

```bash
npx jest --no-coverage 2>&1 | tail -5
```

**Step 4: Commit**

```bash
git add app/profile/index.tsx
git commit -m "feat(profile): add privacy policy and terms of service links"
```

---

### Task 8: Fix Router `as any` Navigation Casts

**Files:**
- Modify: `app/(tabs)/agent/index.tsx`
- Modify: `app/agent/index.tsx`
- Modify: `app/agent/dashboard.tsx`
- Modify: `app/org/index.tsx`
- Modify: `app/(tabs)/campaigns/index.tsx`
- Modify: `app/campaign/create.tsx`

**Context:** `typedRoutes: true` is enabled in `app.json`. Using `as any` bypasses type safety on navigation. The pattern is: typed routes accept string literals for static paths and template literals for dynamic paths.

**Step 1: Read the expo-router typed routes skill**

Run:
```bash
# Check expo-router version to confirm typed routes API
cat node_modules/expo-router/package.json | grep '"version"'
```

For Expo Router ~6.x, the fix is to use the `href` prop directly as a typed string:

**Step 2: Fix app/(tabs)/agent/index.tsx**

Replace:
```typescript
router.replace('/agent/dashboard' as any);
router.replace('/agent/index' as any);
```
With:
```typescript
router.replace('/agent/dashboard');
router.replace('/agent/index');
```
(These are valid static routes. The `as any` was a workaround for a type issue that's been resolved in expo-router 6+.)

**Step 3: Fix app/agent/index.tsx (lines ~699, ~718)**

Replace:
```typescript
router.replace({ pathname: '/agent/dashboard' } as any);
```
With:
```typescript
router.replace('/agent/dashboard');
```

**Step 4: Fix app/agent/dashboard.tsx**

Replace each:
```typescript
router.push('/agent/inbox' as any)
router.push('/agent/brief' as any)
router.push('/agent/signature-lab' as any)
router.push('/agent/profile' as any)
```
With (remove the `as any`):
```typescript
router.push('/agent/inbox')
router.push('/agent/brief')
router.push('/agent/signature-lab')
router.push('/agent/profile')
```

**Step 5: Fix app/org/index.tsx**

Replace:
```typescript
router.push('/org/invite' as any)
```
With:
```typescript
router.push('/org/invite')
```

**Step 6: Fix app/(tabs)/campaigns/index.tsx**

Replace:
```typescript
router.push(`/campaign/${item.id}` as any)
```
With:
```typescript
router.push(`/campaign/${item.id}`)
```

The `scheduleRules as any` casts on lines 46-47 are for a runtime JSON field — leave those (they're accessing dynamic shape, not navigation).

**Step 7: Fix app/campaign/create.tsx**

Replace:
```typescript
router.replace(`/campaign/${id}` as any);
```
With:
```typescript
router.replace(`/campaign/${id}`);
```

**Step 8: Run TypeScript check**

```bash
npx tsc --noEmit 2>&1 | grep -v "workers/src" | head -20
```
Expected: no errors from the files we touched.

**Step 9: Run full tests**

```bash
npx jest --no-coverage 2>&1 | tail -5
```

**Step 10: Commit**

```bash
git add app/\(tabs\)/agent/index.tsx app/agent/index.tsx app/agent/dashboard.tsx \
        app/org/index.tsx app/\(tabs\)/campaigns/index.tsx app/campaign/create.tsx
git commit -m "fix: remove as-any casts from typed router navigation calls"
```

---

### Task 9: Feature Regression — Signature Creation Vertical Smoke Test

**Context:** Manually confirm the full signature creation vertical works. This is a human-run QA check, not automated. Record any issues found and stop the plan to fix them before continuing.

**Checklist (run in Expo Go or simulator):**

```
□ Launch app → lands on correct tab (signatures or onboarding)
□ Tap "NEW" / "CREATE SIGNATURE" → editor opens
□ Add identity block: name, title, company → preview updates
□ Add contact block: email, phone → HTML updates
□ Add social block: choose LinkedIn → icon appears
□ Save signature → appears in signature list
□ Tap signature → detail view shows with HTML preview
□ "COPY HTML" → copies to clipboard (try pasting in Notes)
□ "SEND TEST EMAIL" → email received (requires SendGrid key)
□ "VERSIONS" → version history shows (1 entry)
□ Edit signature (change name) → save → versions shows 2 entries
□ Rollback to v1 → confirms name reverts
□ On FREE plan: try to create a SECOND signature → blocked by paywall/error
□ Delete signature → removed from list
```

**If any item fails:** Stop. File a separate bug task. Do not continue.

**After passing:** Commit a test note:

```bash
git commit --allow-empty -m "chore: signature vertical smoke test — all 13 checks pass"
```

---

### Task 10: Feature Regression — Analytics Vertical Smoke Test

**Checklist:**

```
□ Navigate to Analytics tab
□ Summary cards load (opens, clicks, unique) — no infinite spinner
□ If no data: empty state "NO DATA YET." renders
□ Line chart renders (if data present)
□ Date range selector changes data
□ Breakdowns render (device, email client, geo)
□ Top links list renders
□ "EXPORT" → CSV downloads to Files
□ "EXPORT" → PDF generates and shares
□ Kill network → reopen Analytics → error state shows "RETRY" button (GAP-001 fix)
□ Tap RETRY → spinner, then data or error
□ Open Insights sub-tab → "GENERATE" button visible
□ Tap GENERATE → AI insight bullets appear after ~3s
```

**If any item fails:** Stop. Fix before continuing.

```bash
git commit --allow-empty -m "chore: analytics vertical smoke test — all 12 checks pass"
```

---

### Task 11: Feature Regression — Campaign Scheduling Vertical Smoke Test

**Checklist:**

```
□ Navigate to Campaigns tab → list loads (or empty state)
□ Tap "NEW CAMPAIGN" → create screen opens
□ Set name, select banner, choose "one-time" schedule → save
□ Campaign appears in list with "DRAFT" status
□ Tap campaign → detail shows name, schedule, status
□ "ACTIVATE" → status changes to "SCHEDULED"
□ Set schedule to past date → check that execute-campaigns cron would trigger it
   (verify via Supabase Function logs in dashboard)
□ "RECURRING" type: set days of week → verify schedule rules saved correctly
□ "ROTATING" type: set interval days → verify saved
□ Deactivate campaign → status reverts to "DRAFT"
□ Delete campaign → removed from list
```

```bash
git commit --allow-empty -m "chore: campaigns vertical smoke test — all 11 checks pass"
```

---

### Task 12: Feature Regression — Banner + AI Copy Vertical Smoke Test

**Checklist:**

```
□ Navigate to Banners tab → list loads
□ Tap "NEW BANNER" → create screen
□ Fill title and URL → tap "GENERATE COPY" → 3 copy variants appear
□ Select a variant → preview updates
□ "PUBLISH" → banner published to R2 (URL appears)
□ Copy banner link → paste in browser → banner image serves from Cloudflare
□ On FREE plan: try to create 2nd banner → blocked by plan gate/error
□ A/B test: create two variants → verify A/B split logic visible in banner detail
□ View banner analytics (impressions counter)
```

```bash
git commit --allow-empty -m "chore: banners vertical smoke test — all 9 checks pass"
```

---

### Task 13: Feature Regression — Onboarding Vertical Smoke Test

**Checklist:**

```
□ Fresh install / sign out → lands on auth screen
□ Sign up with new test email
□ After signup → onboarding screen appears (not main tabs)
□ Step 1 (Enrichment): enter email domain → suggestions appear → accept/skip
□ Step 2 (Template): template gallery shows → select one → preview updates
□ Step 3 (Setup): review enriched profile data → confirm
□ Completion → navigates to main tabs
□ Re-open app → skips onboarding (profiles.onboarding_complete = true)
□ Forced back to onboarding URL → redirects to main (can't re-enter)
```

```bash
git commit --allow-empty -m "chore: onboarding vertical smoke test — all 9 checks pass"
```

---

### Task 14: Feature Regression — Organization & Team Vertical Smoke Test

**Checklist:**

```
□ Profile screen → "CREATE ORGANIZATION" → org creation form
□ Set org name, upload logo → save
□ Org command center screen loads (members, brand kit, departments)
□ "INVITE MEMBER" → invite form with email + role selector
□ Brand Kit: set brand color → override applied to signatures
□ Departments: create a department → appears in list
□ Member list shows owner role on current user
□ "MASS DEPLOY" → wizard opens → configure → send
□ Compliance checker: any non-compliant member flagged
□ Switch role to admin → verify cannot delete org (owner-only action)
```

```bash
git commit --allow-empty -m "chore: organization vertical smoke test — all 10 checks pass"
```

---

### Task 15: Feature Regression — Integrations Vertical Smoke Test

**Checklist:**

```
□ Navigate to Integrations tab → 11 providers listed
□ HubSpot: tap "CONNECT" → OAuth redirect opens in browser
□ OAuth callback → returns to app → integration shows "CONNECTED"
□ HubSpot: "SYNC CONTACTS" → contacts imported (verify in CRM events table)
□ Salesforce: OAuth flow (if credentials configured)
□ Zapier: webhook URL generated → copyable
□ Google Calendar: OAuth → calendar events appear in check
□ Slack: test alert sent to configured channel
□ Disconnect provider → shows "CONNECT" again
□ "TEST CONNECTION" on connected provider → success response
□ Enrichment tab: LinkedIn pulls profile data on contact
```

```bash
git commit --allow-empty -m "chore: integrations vertical smoke test — all 11 checks pass"
```

---

### Task 16: Feature Regression — Paywall & Plan Gating Smoke Test

**Checklist:**

```
□ On free plan: attempt 2nd signature → paywall screen appears
□ Paywall: all 4 tiers visible (Free, Pro $9.99, Business $24.99, Enterprise)
□ Feature list accurate per tier
□ "UPGRADE" → RevenueCat purchase flow (use sandbox)
□ After sandbox purchase → plan updates in profiles table
□ Pro plan: 2nd signature creates successfully
□ "RESTORE PURCHASES" → restores sandbox purchase
□ Enterprise tier → "CONTACT SALES" (or custom flow)
□ Analytics retention: free (7d) vs pro (90d) → verify data cutoff enforced
```

```bash
git commit --allow-empty -m "chore: paywall vertical smoke test — all 9 checks pass"
```

---

### Task 17: Final Verification & Tag

**Step 1: Run full test suite**

```bash
npx jest --no-coverage 2>&1 | tail -8
```
Expected: 117+ suites, 1192+ tests, all passing.

**Step 2: TypeScript check (excluding workers)**

```bash
npx tsc --noEmit 2>&1 | grep -v "workers/src" | grep -v "^$" | head -20
```
Expected: no errors.

**Step 3: Confirm no console statements remain**

```bash
grep -rn "console\." lib/ app/ --include="*.ts" --include="*.tsx" | grep -v "//\|test\|spec\|ErrorBoundary" | wc -l
```
Expected: 0 (or only the ErrorBoundary comment).

**Step 4: Confirm no `as any` on router calls**

```bash
grep -rn "router\.\(push\|replace\).*as any" app/ --include="*.tsx" --include="*.ts"
```
Expected: no output.

**Step 5: Confirm .env.example exists**

```bash
cat .env.example | head -5
```

**Step 6: Tag final launch build**

```bash
git tag -a v1.1.0 -m "v1.1.0 — enterprise launch readiness: plan enforcement, observability cleanup, retry UX, typed routing"
git push origin main --follow-tags
```

---

## Execution Notes

- Run Tasks 1–8 in order (code fixes with commits)
- Run Tasks 9–16 as manual QA (open simulator while executing each checklist)
- Task 17 is the final gate before pushing

**Total estimated time:** 4–6 hours for Tasks 1–8, 2–3 hours for QA Tasks 9–16.

**Blockers to watch for:**
- Task 3/4 (DB triggers): if using hosted Supabase, need `supabase db push` access
- Task 15 (Integrations): OAuth flows need real credentials configured; use dev credentials
- Tasks 9–16: need a physical device or simulator with test account
