# Feature Status Matrix (June 5, 2026)

This file is the implementation-truth companion to the PRD-oriented README.

Status legend:

- `✅ Complete`: implemented and validated for current phase.
- `🔧 Partial`: implemented in part, but acceptance gates still open.
- `❌ Missing`: not implemented in runtime surface.
- `⏸ Deferred`: intentionally not in current phase scope; tracked in Linear.

## A) Delivery Gate Features

| Capability | Status | Evidence | Owner Issue(s) |
| --- | --- | --- | --- |
| Toolchain determinism (lint/typecheck/test + CI) | ✅ Complete | `.github/workflows/ci.yml`, `docs/DEVELOPMENT.md` | `DRA-133` |
| Duplicate artifact guard (`* 2` / `* 3`) | ✅ Complete | `scripts/check-no-duplicate-suffix.sh`, CI check | `DRA-135` |
| Core frontend module graph restoration | 🔧 Partial | Imports restored; issue in review | `DRA-134` |
| Edge function parity inventory + mapping | 🔧 Partial | `docs/EDGE_FUNCTION_PARITY_MATRIX.md` | `DRA-136` |
| README/PRD claim reconciliation | 🔧 Partial | README canonical runtime section updated; further pass active | `DRA-144` |
| Critical route group completion | ❌ Missing | Empty/incomplete flows remain | `DRA-140` |
| Design token + brand system in code | ❌ Missing | Token standardization not complete | `DRA-141` |
| Accessibility + interaction-state completion | ❌ Missing | Full state and a11y pass pending | `DRA-143` |
| Integration + E2E launch-critical coverage | ❌ Missing | Partial tests only; gate suite pending | `DRA-142` |
| Security hardening (secrets/validation/contracts) | ❌ Missing | Standardized policy and contracts pending | `DRA-146` |
| App Store asset + metadata production pack | ❌ Missing | Placeholder templates/assets remain | `DRA-137` |
| In-app account deletion (Apple requirement) | 🔧 Partial | `delete-account` fn + `account_deletion_audit` + Settings UI (code+tests); deploy + counsel-approved legal docs pending | `P0-008` |
| Universal links + associated domains | ❌ Missing | URL scheme exists; UL stack not complete | `DRA-139` |
| EAS/TestFlight reproducible runbook | ❌ Missing | Submission config and runbook incomplete | `DRA-145` |
| Brand voice + microcopy consistency | ❌ Missing | App-wide copy pass not complete | `DRA-147` |

## B) Product Capability Reality (Launch-Critical View)

| Product Capability | Status | Notes | Owner Issue(s) |
| --- | --- | --- | --- |
| Signature generation API (`generate-signature`) | 🔧 Partial | Runtime exists; broader contract/test gate still open | `DRA-136`, `DRA-142` |
| Signature tracking (default + durable) | ✅ Complete | Open pixel + link wrapping on by default; `tracked_links` upsert + stale cleanup; install guard blocks untracked installs | `P0-003` |
| Banner generation + variant logic | 🔧 Partial | `generate-banner`, `generate-banner-copy`, winner resolve exist | `DRA-136`, `DRA-142` |
| Banner delivery via worker (`/b/:id`) | 🔧 Partial | Assigned banners serve through the worker for impressions/A-B/campaign swaps; worker deploy validation pending | `P0-004` |
| Analytics summary + insights | 🔧 Partial | Runtime exists; end-to-end validation and docs parity still open | `DRA-136`, `DRA-142`, `DRA-144` |
| Automation evaluation + digest | 🔧 Partial | Core functions exist; hardening/test completion pending | `DRA-136`, `DRA-146`, `DRA-142` |
| Campaign execution scheduler path | 🔧 Partial | `execute-campaigns` exists with cron hook; integration coverage pending | `DRA-136`, `DRA-142` |
| Dynamic block creation | 🔧 Partial | Create path exists; broader route/UX completion pending | `DRA-136`, `DRA-140`, `DRA-143` |
| Integrations OAuth/testing/sync | 🔧 Partial | Functions exist; contract hardening and route completion pending | `DRA-136`, `DRA-140`, `DRA-146`, `DRA-142` |
| Organization command center APIs | ❌ Missing | Legacy PRD claims not present as canonical runtime endpoints | `DRA-136`, `DRA-140` |
| Animated logo edge API | 🔧 Partial | `animate-logo` + `animated_assets` + renderer (GIF/MSO fallback) + editor controls (code+tests); Gemini/GIF/R2 deploy validation pending | `P0-005` |
| QR generation edge API | ❌ Missing | No canonical runtime endpoint | `DRA-136` |

## C) Deferred/Legacy Contract Notes

- Legacy PRD endpoint naming was formally reconciled under strategy issue `DRA-154` (Done): canonicalize docs/contracts on implemented edge function names for this phase.
- Deferred or unimplemented legacy endpoint claims remain tracked in backend parity scope (`DRA-136`) and route completion scope (`DRA-140`).

## D) Update Protocol (Required)

1. When any linked issue changes status, update this matrix in the same change set.
2. Do not add a launch-facing README claim unless the corresponding row here is `✅ Complete` or explicitly marked `🔧 Partial` with owner issue link.
3. Keep `docs/EDGE_FUNCTION_PARITY_MATRIX.md` and README section 5.3 synchronized with this file.
