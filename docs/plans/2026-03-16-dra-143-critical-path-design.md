# DRA-143 Critical Path Accessibility + State Design

## Goal

Tighten the iOS-first critical path so auth, setup, install, profile, and paywall flows have consistent accessible state messaging, explicit disabled guidance, and no generic or hidden failure modes.

## Scope

Included routes:
- `app/(auth)/login.tsx`
- `app/(auth)/signup.tsx`
- `app/(auth)/forgot-password.tsx`
- `app/setup/index.tsx`
- `app/setup/review.tsx`
- `app/signature/[id]/install.tsx`
- `app/profile/index.tsx`
- `app/paywall/index.tsx`

Included shared UI:
- `components/ui/*` for a reusable inline status treatment
- `docs/` for a checklist that can be referenced in future reviews

## Problem Summary

The current routes mostly function, but several state treatments are still below the quality bar:
- auth and setup screens rely on plain text fragments for errors/success instead of a reusable, scannable state treatment
- some disabled/loading states are implicit rather than explained
- paywall and profile still rely on Alert-heavy feedback for key account/subscription actions
- install feedback exists, but success/error notices are visually weak and not standardized
- accessibility semantics for stateful messages are inconsistent across the critical path

## Approaches Considered

### 1. Route-local fixes only
Pros:
- fastest
- low shared-surface risk

Cons:
- repeats state styling logic
- invites further drift
- weakens long-term consistency

### 2. Shared inline status component plus route-targeted cleanup
Pros:
- consistent visual and accessibility contract
- small enough to ship safely
- reusable across future DRA-143 and DRA-147 work

Cons:
- slightly more upfront work than route-local patches

### 3. Full critical-path design refresh
Pros:
- strongest visual coherence

Cons:
- too broad for this slice
- mixes state/accessibility repair with product redesign

## Recommendation

Use approach 2.

Build one shared inline status banner and apply it only where the current critical path already exposes state copy. Pair that with route-level disabled/loading guidance, then document a lightweight state/accessibility checklist in docs.

## UX Contract

### Shared state banner
- square-edged, tokenized surface
- variants: `error`, `success`, `info`
- supports eyebrow, title, body, optional action CTA
- should read cleanly on iPhone widths without modal interruption
- should be suitable for inline account, install, and auth feedback

### Route expectations
- Auth: validation and provider errors use the shared banner; loading copy stays adjacent to the CTA; success routes remain clear and calm
- Setup: disabled state explains why the user cannot continue yet; enrichment failure presents a clear manual continuation path
- Install: copy/test-email outcomes use the shared banner instead of isolated uppercase fragments
- Profile: save/reset legal/account actions surface status inline where feasible; route-level load states stay explicit
- Paywall: unavailable purchases and restore outcomes have inline status messaging instead of alert-only behavior

## Accessibility Requirements
- state messages must be discoverable as text, not color-only
- route-level progress messaging must remain visible during loading
- touch targets remain on the 44pt baseline
- banner CTA labels must use explicit verbs
- progress indicators and key sections should have descriptive accessibility labels where missing

## Testing Strategy
- extend existing route tests for auth/setup/install/profile/paywall
- add a focused shared-component test for the new status banner
- verify lint, typecheck, and CI tests after changes

## Out of Scope
- full account deletion implementation (`DRA-179`)
- broad brand-voice rewrite (`DRA-147`)
- redesign of overall information architecture
