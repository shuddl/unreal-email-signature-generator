# Technical Debt Registry

> **Last Updated:** 2026-03-02
> **Purpose:** Centralized tracker for all known technical debt. Each item includes location, severity, and remediation guidance.

---

## Critical (Must fix before production)

### TD-001: DALL-E URLs expire after ~1 hour
- **Location:** `supabase/functions/generate-banner/index.ts:156`
- **TODO in code:** `// TODO: Download and re-upload to R2 via worker. DALL-E URLs expire after ~1 hour.`
- **Impact:** Generated banner images break after ~1 hour. Users see broken images in their signatures.
- **Fix:** After DALL-E generates the image, download it and upload to R2 bucket via the Cloudflare Worker. Store the permanent R2 URL in the `banners.image_url` column instead of the ephemeral DALL-E URL.
- **Files to modify:**
  - `supabase/functions/generate-banner/index.ts` — add download + R2 upload step after DALL-E call
  - `workers/src/index.ts` — may need a new route (e.g., `POST /upload`) or use R2 binding directly
  - `workers/src/types.ts` — R2 `ASSETS` binding already declared

### TD-002: Banner impression counter never incremented
- **Location:** `workers/src/routes/banner.ts:41`
- **TODO in code:** `// TODO: Increment banners.impressions counter (create RPC similar to increment_link_clicks)`
- **Impact:** Banner impression counts in the database are always 0. Analytics dashboard shows inaccurate data.
- **Fix:** Create a Supabase RPC function `increment_banner_impressions(banner_id UUID)` similar to the existing `increment_link_clicks` RPC. Call it fire-and-forget from the banner handler alongside `logEvent`.
- **Files to modify:**
  - `supabase/migrations/` — new migration adding the RPC function
  - `workers/src/routes/banner.ts` — call the RPC after logging the event

---

## Important (Should fix soon)

### TD-003: Signature integration incomplete — assignToSignature doesn't inject banner block
- **Location:** `lib/stores/banners.ts` — `assignToSignature` method
- **Source:** Phase 7 final code review (I1)
- **Impact:** Assigning a banner to a signature updates the database foreign key but doesn't actually inject a banner block into the signature's block config or HTML.
- **Fix:** When `assignToSignature` is called, also update the signature's config JSON to include/replace a banner block pointing to the assigned banner's image URL. Regenerate the signature HTML.
- **Files to modify:**
  - `lib/stores/banners.ts` — update `assignToSignature` to also modify signature config
  - `lib/stores/signatures.ts` — may need a method to inject/replace a banner block

### TD-004: BannerRecord uses `string` instead of union types for stylePreset and dimensions
- **Location:** `lib/types/banner.ts` — `BannerRecord` interface
- **Source:** Phase 7 code quality review (I2)
- **Impact:** No compile-time safety for banner style presets and dimensions. Typos or invalid values won't be caught by TypeScript.
- **Fix:** Change `stylePreset: string` to `stylePreset: StylePreset` and `dimensions: string` to `dimensions: BannerDimension` in the `BannerRecord` interface. Update the `toRecord()` mapper in `lib/stores/banners.ts` to cast safely.
- **Files to modify:**
  - `lib/types/banner.ts` — narrow types on BannerRecord
  - `lib/stores/banners.ts` — update `toRecord()` cast

### TD-005: Prompt builder duplicated between app and edge function
- **Location:**
  - `lib/banners/prompt-builder.ts` (app-side)
  - `supabase/functions/generate-banner/index.ts:18-40` (edge function copy)
- **Source:** Phase 7 code quality review (I3)
- **Comment in code:** `// NOTE: Keep in sync with lib/banners/prompt-builder.ts`
- **Impact:** Logic drift risk — changes to one copy must be manually replicated to the other.
- **Fix:** Accept as necessary limitation (Deno edge functions can't import from app lib/) OR extract to a shared package. For now, add automated tests that verify both copies produce identical output for the same inputs.
- **Files to modify:**
  - Add cross-validation test in `__tests__/banners/`

### TD-006: No client-side prompt length validation on banner create screen
- **Location:** `app/banner/create.tsx`
- **Source:** Phase 7 code quality review (I4)
- **Impact:** Users can type a very long prompt and only discover the 500-char limit when the edge function rejects it. Poor UX.
- **Fix:** Add a `maxLength={500}` prop to the TextInput and show a character counter.
- **Files to modify:**
  - `app/banner/create.tsx` — add maxLength and counter UI

### TD-007: No test coverage for worker banner handler
- **Location:** `workers/src/routes/banner.ts`
- **Source:** Phase 7 code quality review (I5)
- **Impact:** Banner serving logic (lookup, validation, redirect, open redirect protection) has no automated tests.
- **Fix:** Add unit tests mocking fetch and verifying: 404 for missing banners, 404 for inactive banners, 302 redirect for valid banners, open redirect protection for non-http(s) URLs.
- **Files to modify:**
  - Create `workers/tests/routes/banner.test.ts` (or similar test location for workers)

---

## Low Priority (Nice to have)

### TD-008: Send test email function not wired up
- **Location:** `supabase/functions/send-test-email/index.ts:70`
- **TODO in code:** `// TODO: Wire up actual email sending via Resend when API key is configured`
- **Impact:** "Send Test Email" feature returns a mock response instead of sending a real email.
- **Fix:** Integrate Resend API. Check for `RESEND_API_KEY` env var, call Resend's send endpoint with the signature HTML.
- **Files to modify:**
  - `supabase/functions/send-test-email/index.ts`

### TD-009: Pre-existing TypeScript errors for Cloudflare Worker types
- **Location:** `workers/src/types.ts`
- **Impact:** `R2Bucket` and `KVNamespace` types show errors when running `tsc` from the app root because they're Cloudflare-specific globals resolved by the worker's own tsconfig, not the app's.
- **Fix:** Either exclude `workers/` from the root `tsconfig.json` or add a project reference. These types compile correctly when building the worker independently.
- **Files to modify:**
  - `tsconfig.json` — add exclude for `workers/`

---

## Summary

| ID | Severity | Status | Category |
|----|----------|--------|----------|
| TD-001 | Critical | Resolved | Backend — Banner Generation |
| TD-002 | Critical | Resolved | Backend — Analytics |
| TD-003 | Important | Resolved | Frontend — Banner Integration |
| TD-004 | Important | Resolved | Types — Type Safety |
| TD-005 | Important | Resolved | Architecture — Code Duplication |
| TD-006 | Important | Resolved | Frontend — UX |
| TD-007 | Important | Resolved | Testing — Coverage Gap |
| TD-008 | Low | Resolved | Backend — Email |
| TD-009 | Low | Resolved | Build — TypeScript Config |
