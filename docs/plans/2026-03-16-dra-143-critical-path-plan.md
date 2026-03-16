# DRA-143 Critical Path Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Standardize accessible state messaging and critical-path UX feedback across auth, setup, install, profile, and paywall.

**Architecture:** Add a reusable inline status banner in the shared UI layer, then apply it to the critical-path routes and extend the existing route tests. Keep the change set behaviorally narrow: improve state clarity, accessibility, and feedback without redesigning route structure.

**Tech Stack:** React Native, Expo Router, TypeScript, Jest, Testing Library.

---

### Task 1: Add Shared Inline Status Banner
- Files:
  - Create: `components/ui/StatusBanner.tsx`
  - Modify: `components/ui/index.ts`
  - Test: `__tests__/components/StatusBanner.test.tsx`
- Write failing tests for variant rendering and optional CTA.
- Implement tokenized `error`, `success`, `info` variants.
- Run the focused component test.

### Task 2: Upgrade Auth + Setup State Messaging
- Files:
  - Modify: `app/(auth)/login.tsx`
  - Modify: `app/(auth)/signup.tsx`
  - Modify: `app/(auth)/forgot-password.tsx`
  - Modify: `app/setup/index.tsx`
  - Update tests under `__tests__/screens/auth-*.test.tsx` and `__tests__/screens/setup-start.test.tsx`
- Replace plain error/success fragments with `StatusBanner`.
- Add disabled guidance where progression depends on valid input.
- Keep analytics events and submission guards intact.

### Task 3: Upgrade Install + Profile + Paywall Feedback
- Files:
  - Modify: `app/signature/[id]/install.tsx`
  - Modify: `app/profile/index.tsx`
  - Modify: `app/paywall/index.tsx`
  - Update tests: `__tests__/screens/install.test.tsx`, `__tests__/screens/profile.test.tsx`, `__tests__/screens/paywall.test.tsx`
- Replace weak inline notices / alert-only outcomes with visible status treatment where practical.
- Keep route-level load/error states explicit.
- Preserve current purchase/account behavior; improve only clarity and accessibility.

### Task 4: Add Checklist + Verify
- Files:
  - Create: `docs/UI_ACCESSIBILITY_STATE_CHECKLIST.md`
  - Optionally modify: `docs/DEVELOPMENT.md`
- Add a concise merge checklist for future active-screen work.
- Run:
  - `npm run lint`
  - `npm run typecheck`
  - `npm test -- __tests__/components/StatusBanner.test.tsx __tests__/screens/auth-login.test.tsx __tests__/screens/auth-signup.test.tsx __tests__/screens/auth-forgot-password.test.tsx __tests__/screens/setup-start.test.tsx __tests__/screens/install.test.tsx __tests__/screens/profile.test.tsx __tests__/screens/paywall.test.tsx --runInBand`
  - `npm run test:ci`
