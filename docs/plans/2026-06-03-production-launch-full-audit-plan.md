# Email Siggy Production Launch Full Audit Plan

> For Codex: REQUIRED SKILLS before implementation: `superpowers:executing-plans`, `superpowers:systematic-debugging`, `superpowers:test-driven-development`, `superpowers:verification-before-completion`, `expo:codex-expo-run-actions`, and `build-ios-apps:ios-debugger-agent`.

Date: 2026-06-03

Goal: make Email Siggy production-launchable as an iOS-first, best-in-class email signature platform that generates polished animated email signatures, serves trackable dynamic content, captures analytics, triggers automations, supports teams, and can pass App Store review.

Architecture: Expo Router React Native iOS app, Zustand stores, Supabase Auth/Postgres/RLS/Edge Functions, Cloudflare Workers/R2/KV for tracking and image delivery, Resend for email, RevenueCat for subscriptions, EAS for production builds and submit.

Current launch verdict: NOT PRODUCTION READY.

Primary reason: the repo has broad feature scaffolding, but the launch-critical paths are not complete end to end. The biggest gaps are duplicate source artifacts, blocked native build reproducibility, missing animated logo/signature engine, signatures not tracked by default, banner assignment bypassing the worker banner tracking route, backend/API/documentation drift, placeholder legal docs, incomplete App Store setup, and missing real-device journey validation.

## Evidence Captured In This Audit

- `npm run check:duplicate-artifacts` fails because duplicate `* 2` and `* 3` files exist under `components`, `lib`, `__tests__`, `docs`, and `supabase/functions`.
- `npm run security:secrets` passes.
- Worker typecheck passes: `cd workers && npm run typecheck`.
- App typecheck was still running after several minutes with no output during this audit; treat as blocked until duplicate artifacts are removed and typecheck finishes reliably.
- Previous iOS native rebuild was blocked by CocoaPods/Xcodeproj/Nanaimo parse error during `pod install`, while an already installed dev client could be launched.
- The app has 58 Expo route screens and 187 test files, but broad test presence does not prove production completeness.
- `docs/FEATURE_STATUS_MATRIX.md` and `docs/EDGE_FUNCTION_PARITY_MATRIX.md` already document multiple missing/partial features, including animated logo API, org APIs, analytics timeseries/export, and QR generation endpoint.
- `docs/PRIVACY_POLICY.md` and `docs/TERMS_OF_SERVICE.md` are placeholder templates and cannot be launched.
- `app.json` declares version `1.0.0`; `ios/EmailSiggy/Info.plist` declares `0.1.0`.
- `eas.json` production submit fields are blank.
- `app.json` has a URL scheme but no associated domains/universal links.
- App Store privacy details must disclose data collection and third-party partner practices, and account-creating apps must provide in-app account deletion per Apple guidance.
- EAS production release requires a production build and submit credentials/env configured in EAS.

Official release references:

- Apple app privacy details: https://developer.apple.com/app-store/app-privacy-details/
- Apple account deletion guidance: https://developer.apple.com/support/offering-account-deletion-in-your-app/
- Apple App Review Guidelines: https://developer.apple.com/app-store/review/guidelines/
- Expo iOS submit: https://docs.expo.dev/submit/ios/
- Expo EAS environment variables: https://docs.expo.dev/eas/environment-variables/

## Non-Negotiable Product Requirements

- Every generated signature is table-based HTML with inline styles.
- Tracking is on by default for installable signatures unless explicitly disabled by user/privacy policy.
- Every trackable link has a durable `tracked_links` row before the signature is considered saved/installable.
- Every signature includes a worker open pixel when tracking is enabled.
- Every banner inserted into a signature uses the Cloudflare worker banner route for impression tracking and dynamic resolution, not a static R2 asset URL.
- Animated signatures use email-safe animated GIF assets with first-frame/static fallbacks for Outlook/MSO and degraded clients.
- Dynamic content updates without reinstall for banners and dynamic image blocks.
- Analytics is actionable: rules, digests, alerts, and recommendations are backed by stored events and auditable automation logs.
- UI and backend ship in parity. No screen may claim a feature whose server contract is missing.
- Production release cannot proceed while placeholder legal docs, missing account deletion, or blank submit config remain.

## P0 Launch Blockers

### P0-001 Clean Duplicate Artifacts And Restore Source Ownership

Confidence: GREEN 95%.

Files:

- `components/**`
- `lib/**`
- `__tests__/**`
- `docs/**`
- `supabase/functions/**`
- `scripts/check-no-duplicate-suffix.sh`

Problem:

The duplicate guard fails and reports many `* 2` and `* 3` files. TypeScript includes `**/*.ts` and `**/*.tsx`, so duplicate source files can silently widen or corrupt the program graph.

Tasks:

- Decide canonical file for every duplicate pair/triple.
- Diff each duplicate against its canonical file before deletion.
- Preserve any newer intentional content by merging into canonical files.
- Delete duplicate suffix artifacts only after review.
- Add a regression test or script fixture proving new duplicate suffixes fail CI.
- Re-run duplicate guard, app typecheck, lint, format check, tests, worker typecheck.

Acceptance:

- `npm run check:duplicate-artifacts` passes.
- No files matching `* 2*` or `* 3*` remain in scanned paths.
- `git diff` shows no lost intentional logic.
- Typecheck finishes reliably within normal CI time.

### P0-002 Restore Reproducible Native iOS Build

Confidence: YELLOW 85%.

Files:

- `ios/Podfile`
- `ios/Podfile.lock`
- `ios/Podfile.properties.json`
- `package.json`
- `.nvmrc`
- `.github/workflows/deploy.yml`
- `eas.json`

Problem:

Native rebuild was blocked by a CocoaPods/Xcodeproj/Nanaimo parse error while parsing generated pods project data. The installed simulator app can launch, but production build reproducibility is not proven.

Tasks:

- Reproduce `pod install --no-repo-update --verbose` from a clean local pod state.
- Capture exact CocoaPods, Ruby, Xcode, Node, Expo, React Native, and RevenueCat versions.
- Identify the malformed file or podspec/project section causing Nanaimo parse failure.
- Validate whether the RevenueCat git pin is still needed or now creates instability.
- Align CI Node version with `.nvmrc` and `package.json` engine.
- Run `npx expo-doctor`.
- Run `npx expo prebuild --clean --platform ios` only after preserving intentional native changes.
- Run `npx expo run:ios --device` or simulator equivalent.
- Run `eas build --platform ios --profile production --local` once local native build passes.

Acceptance:

- Fresh clone can install pods and build iOS without manual local state.
- `ios/EmailSiggy.xcodeproj` opens/builds from Xcode.
- Production EAS local build succeeds.
- Build commands and known tool versions are recorded in `docs/ops/LOCAL_ENV_HEALTH.md`.

### P0-003 Make Signature Tracking Default And Durable

Confidence: GREEN 92%.

Files:

- `lib/stores/signatures.ts`
- `lib/html-generator/types.ts`
- `lib/html-generator/generator.ts`
- `lib/html-generator/tracking.ts`
- `lib/constants/config.ts`
- `lib/enrichment/build-signature.ts`
- `lib/stores/templates.ts`
- `lib/stores/ai-signature-generator.ts`
- `__tests__/stores/signatures.test.ts`
- `__tests__/html-generator/integration.test.ts`
- `__tests__/critical-path/onboarding-signature-install-analytics.e2e.test.tsx`

Problem:

`generateSignatureHTML` only applies tracking when `config.tracking` exists. `DEFAULT_CONFIG` has no tracking. Enrichment-generated configs and AI-generated configs also omit tracking. This means signatures can be saved and installed without open pixels, wrapped links, or tracked link rows.

Tasks:

- Add a single helper that injects tracking config using signature ID and `Config.cloudflare.workerUrl`.
- Apply tracking helper in create, update, template apply, enrichment review, AI save, version rollback, and any import/clone path.
- Fail visible save/install if worker URL is missing in production.
- Upsert `tracked_links` before marking a signature installable.
- Delete or deactivate stale tracked links when destination URLs are removed.
- Preserve opt-out support only through explicit settings and compliant disclosure.
- Add regression tests for default create, enrichment, AI, template, and rollback paths.

Acceptance:

- New signatures contain open pixel HTML by default.
- HTTP/HTTPS links are wrapped through `/c/:shortCode` by default.
- `tracked_links` rows exist for every wrapped URL before install flow succeeds.
- Missing worker URL blocks production install with a useful error.
- Tests prove no installed signature is untracked unless explicit opt-out is set.

### P0-004 Route Banners Through Worker For Dynamic Tracking

Confidence: GREEN 94%.

Files:

- `lib/stores/banners.ts`
- `lib/html-generator/blocks/banner.ts`
- `lib/html-generator/types.ts`
- `workers/src/routes/banner.ts`
- `__tests__/stores/banners.test.ts`
- `__tests__/html-generator/blocks/banner.test.ts`
- `__tests__/workers/banner-handler.test.ts`

Problem:

`assignToSignature` currently inserts `banner.imageUrl` into the signature config. That is the static R2 asset URL. It bypasses `/b/:id`, so worker banner impressions, A/B resolution, scheduled campaign overrides, and dynamic updates are not guaranteed to run from installed signatures.

Tasks:

- Add canonical `getBannerServeUrl(workerUrl, bannerId)` helper.
- Store banner block config with `bannerId`, `imageUrl` as worker `/b/:id`, and optional source asset URL for preview only.
- Ensure generated HTML uses `/b/:id` for installed signatures.
- Ensure banner link clicks are wrapped by signature tracking.
- Add tests that assigned banner HTML contains `/b/:id` and not `/assets/banners/...`.
- Add worker tests for impression RPC, analytics event, A/B selection, campaign override, inactive banner failure, and open redirect protection.

Acceptance:

- Installed banner image requests hit Cloudflare worker.
- Banner impressions are logged.
- Scheduled campaign banner swaps appear without signature reinstall.
- A/B banner variants can resolve from the same installed signature.

### P0-005 Build Animated Logo And Animated Signature Engine

Confidence: YELLOW 80%.

Files:

- `lib/html-generator/types.ts`
- `lib/html-generator/blocks/logo.ts`
- `lib/editor/block-defaults.ts`
- `components/editor/**`
- `app/editor/[id].tsx`
- `app/(tabs)/create/index.tsx`
- `app/(tabs)/signatures/ai-generate.tsx`
- `app/profile/index.tsx`
- `supabase/migrations/*_animated_assets.sql`
- `supabase/functions/animate-logo/index.ts`
- `workers/src/routes/upload.ts`
- `workers/src/routes/assets.ts` if split from current asset handler
- `__tests__/html-generator/blocks/logo.test.ts`
- `__tests__/edge-functions/animate-logo.test.ts`
- `__tests__/workers/upload-route.test.ts`

Problem:

The schema has `profiles.animated_logo_url`, and the HTML renderer can display any image URL, but there is no production animated logo engine, no optimization pipeline, no static fallback, no editor UI, and no edge API. This does not satisfy "animated email signatures."

Tasks:

- Define `AnimatedAsset` schema: owner, source image, animated GIF URL, static fallback URL, first-frame URL, dimensions, byte size, frame count, duration, status, provider metadata, moderation state.
- Add `LogoBlockConfig` fields: `assetId`, `animatedImageUrl`, `staticFallbackUrl`, `animationMode`, `msoFallback`, `width`, `height`, `altText`.
- Implement `animate-logo` edge function that validates auth, accepts source logo/image or prompt, generates or processes an email-safe animated GIF, uploads to R2, stores asset metadata, and returns both animated and static URLs.
- Enforce email-safe constraints: GIF output, width/height locked, max byte budget, max frame count, optimized palette, alt text required.
- Render GIF for capable clients and MSO conditional static fallback for Outlook desktop.
- Make first frame look intentionally complete because some clients display only first frame.
- Add editor controls: upload/logo select, animation preset, preview, static fallback preview, regenerate, apply to signature.
- Add error states for unsupported source media, over-size outputs, provider failure, and missing upload secret.
- Add tests for GIF MIME, fallback HTML, no WebP in email signatures, and tracked link wrapping on logo link.

Acceptance:

- User can create a signature with an animated logo from the app.
- Installed HTML renders an animated GIF for capable clients and a static fallback for MSO/Outlook.
- Assets are durable R2 URLs, not temporary provider URLs.
- All generated animated assets are size-constrained and tracked in DB.
- Test email includes the animated signature asset.

### P0-006 Fix Runtime Navigation And Device Journey Regressions

Confidence: GREEN 90%.

Files:

- `app/**`
- `components/ui/ScreenHeader.tsx`
- `lib/navigation/go-back-or-fallback.ts`
- `__tests__/screens/**`
- `__tests__/critical-path/**`

Problem:

Recent device screenshots showed no-history dead ends, inability to advance from onboarding/setup, empty/error dead screens, broken tab label layout, settings rows clipped at the left edge, and setup/editor errors. Some raw back-route issues were addressed, but a real-device sweep is still required.

Tasks:

- Walk every user-reachable route on simulator and physical iPhone if available.
- Validate each route has deterministic back/fallback behavior.
- Validate every primary CTA either succeeds or shows a useful recoverable error.
- Fix tab label overflow by reducing labels, using icons, or improving layout.
- Fix settings/org row clipping and safe-area/layout issues.
- Fix onboarding first-page next/skip behavior and workspace restore fallback.
- Fix setup review "open blank editor" and "confirm reviewed data" flows.
- Add route-continuity tests for every fixed path.

Acceptance:

- No reachable screen leaves the user stuck with no back/forward action.
- Bottom tab labels are legible on iPhone portrait.
- Settings/org lists are not clipped.
- Onboarding -> setup -> editor -> install journey completes on simulator.
- Runtime redbox/console error count is zero during critical journey.

### P0-007 Verify And Deploy Automation Rules RLS Fix Remotely

Confidence: GREEN 90%.

Files:

- `supabase/migrations/20260316235500_automation_rules_explicit_rls.sql`
- `lib/stores/automations.ts`
- `__tests__/supabase/automation-rules-rls.test.ts`
- `docs/ops/SUPABASE_MIGRATION_LEDGER_RUNBOOK.md`

Problem:

On-device automation creation previously failed with `new row violates row-level security policy for table "automation_rules"`. A migration exists, but remote deployment and device validation must be proven.

Tasks:

- Verify remote migration ledger includes the explicit RLS migration.
- Confirm authenticated `createRule` works from device.
- Confirm unauthenticated and cross-user inserts fail.
- Confirm service/cron evaluation can read active rules.
- Add a Supabase ledger check to CI or release checklist.

Acceptance:

- Device can create/toggle/delete automation rules.
- RLS tests prove own-row access and cross-user denial.
- Migration deployment is documented and reproducible.

### P0-008 Replace Placeholder Legal Docs And Implement Account Deletion

Confidence: YELLOW 75%.

Files:

- `docs/PRIVACY_POLICY.md`
- `docs/TERMS_OF_SERVICE.md`
- `docs/LEGAL_POLICY_INPUT_BRIEF.md`
- `app/profile/index.tsx`
- `app/settings` or `app/(tabs)/settings/index.tsx`
- `supabase/functions/delete-account/index.ts`
- `supabase/migrations/*_account_deletion_audit.sql`
- `docs/APP_STORE_METADATA.md`

Problem:

Privacy and terms docs are placeholders. App Store submission requires accurate privacy practices. Apps with account creation must allow account deletion initiation in-app.

Tasks:

- Replace placeholder privacy/terms with counsel-approved launch documents.
- Publish public privacy and terms URLs.
- Add privacy choices/deletion route if required.
- Implement authenticated `delete-account` function with reauth/confirmation, data erasure/anonymization, audit record, and Sign in with Apple token revocation where applicable.
- Surface subscription cancellation/refund guidance in deletion flow.
- Update App Store privacy label evidence for all data types: contact info, user content, identifiers, usage data, diagnostics, purchase history, analytics/tracking routes, third-party partners.

Acceptance:

- In-app account deletion is easy to find.
- User can initiate whole-account deletion, not only sign out.
- Legal URLs resolve publicly.
- App Store privacy answers match actual code behavior and processors.

### P0-009 Complete Production Environment And Secrets Contract

Confidence: GREEN 90%.

Files:

- `.env.example`
- `eas.json`
- `.github/workflows/deploy.yml`
- `workers/wrangler.toml`
- `docs/SUPABASE_FUNCTIONS_RUNBOOK.md`
- `docs/SECRETS_POLICY.md`

Problem:

The app depends on Supabase, Cloudflare, Resend, Anthropic, Gemini, RevenueCat, OAuth providers, and cron secrets. EAS production environment is not configured using the current documented `environment` field pattern, submit config is blank, and local `.env` is not enough for production.

Tasks:

- Define required variables by environment: development, preview, production.
- Move production build to EAS `environment: "production"`.
- Keep `eas.json` profiles bound to named EAS environments instead of inline
  shell-substituted public client values.
- Configure EAS variables with correct visibility: public client values as plain/sensitive, server secrets only in Supabase/Cloudflare/EAS job secret contexts.
- Verify Supabase secrets for every edge function.
- Include `COMPUTE_DAILY_AGG_SECRET` for scheduled analytics aggregate recomputation.
- Verify Cloudflare Worker secrets: `SUPABASE_SERVICE_KEY`, `UPLOAD_SECRET`.
- Verify Resend production domain and from address.
- Verify RevenueCat public iOS key and entitlement names.
- Verify OAuth client IDs and redirect URIs for HubSpot, Salesforce, Google.
- Add env validation checks to startup/server functions.

Acceptance:

- Production EAS build does not depend on local `.env`.
- Missing runtime secrets fail visibly at function boundaries.
- Secret scan remains green.
- Runbook lists exact commands for EAS, Supabase, Cloudflare, Resend, RevenueCat, and OAuth setup.

### P0-010 Reconcile API Contract, README, And Feature Matrix

Confidence: GREEN 92%.

Files:

- `README.md`
- `docs/FEATURE_STATUS_MATRIX.md`
- `docs/EDGE_FUNCTION_PARITY_MATRIX.md`
- `docs/SUPABASE_FUNCTIONS_RUNBOOK.md`
- `supabase/functions/**`
- `lib/stores/**`

Problem:

Docs claim features/endpoints that are partial or missing. The README parity matrix reports only 3/26 exact API endpoint parity and 15 missing endpoints against README route names.

Tasks:

- Choose canonical API strategy: implement claimed endpoints or rewrite docs to match shipped function names.
- For launch, do not advertise features that are not complete.
- Implement required missing endpoints for the production promise: `animate-logo`, analytics timeseries/breakdown/export, org deploy/invite/compliance, QR generation if app still claims it, and automation execute if automations are user-triggered.
- Deprecate or remove unreferenced functions or add call sites/tests.
- Update all docs in the same change set.

Acceptance:

- Public docs, in-app copy, App Store metadata, and backend functions align.
- Every launch-claimed endpoint has tests and a frontend call path.
- Feature matrix has no stale "complete" entries contradicted by code.

## P1 Product Completion Workstreams

### P1-001 Email HTML Compatibility And Quality Matrix

Confidence: GREEN 90%.

Files:

- `lib/html-generator/**`
- `__tests__/html-generator/**`
- `docs/email-client-compatibility.md`

Tasks:

- Define Gmail, Apple Mail, Outlook desktop, Outlook web, Yahoo, iOS Mail acceptance matrix.
- Add golden snapshots for every block and layout with tracking enabled.
- Add MSO conditional rendering tests for animated logo fallback.
- Add dark-mode resilience tests where feasible.
- Enforce table-only, inline-only, no unsafe CSS, no JS, no external CSS.
- Add preflight validator before install.

Acceptance:

- Every core block has golden HTML snapshots.
- Validator catches unsupported markup.
- Install flow can show compatibility warnings.

### P1-002 Full Editor Completion

Confidence: GREEN 90%.

Files:

- `app/editor/[id].tsx`
- `components/editor/**`
- `lib/stores/editor.ts`
- `lib/editor/block-defaults.ts`
- `__tests__/editor/**`

Tasks:

- Confirm add/remove/reorder/toggle/edit works for every block type.
- Add animated logo controls.
- Add banner worker route preview vs installed URL distinction.
- Add validation messages before save/install.
- Add autosave/error/retry states.
- Add undo/version snapshot affordance.
- Ensure touch targets and accessibility labels pass.

Acceptance:

- Every block type can be configured from UI and generates valid email HTML.
- Save failures are recoverable and not silently local-only in production.

### P1-003 Setup And Enrichment Completion

Confidence: GREEN 90%.

Files:

- `app/setup/index.tsx`
- `app/setup/review.tsx`
- `lib/stores/enrichment.ts`
- `lib/enrichment/**`
- `supabase/functions/enrich/**`

Tasks:

- Ensure work-email setup always produces a usable draft even with limited enrichment.
- Show source confidence and editable review fields.
- Add retry/manual setup/blank editor actions that cannot dead-end.
- Track setup funnel events.
- Validate domain enrichment and Gravatar fallbacks.

Acceptance:

- New user can create first signature in one journey with or without enrichment success.

### P1-004 Template And Brand System Completion

Confidence: GREEN 90%.

Files:

- `lib/templates/seed-data.ts`
- `app/templates/index.tsx`
- `app/template/[id].tsx`
- `app/org/brand-kit.tsx`
- `lib/constants/design.ts`

Tasks:

- Replace all placeholder image URLs in template seed data.
- Confirm template count, categories, premium gates, and brand application.
- Add brand kit extraction endpoint or remove claim.
- Apply org brand kit consistently to signature generation.
- Add app mascot/logo final assets in SVG/source and App Store sizes.

Acceptance:

- No placeholder template assets remain.
- Template apply results in tracked, installable HTML.

### P1-005 Signature Lifecycle Completion

Confidence: GREEN 92%.

Files:

- `app/(tabs)/signatures/index.tsx`
- `app/signature/[id]/install.tsx`
- `app/signature/[id]/versions.tsx`
- `lib/stores/signatures.ts`
- `lib/stores/install.ts`
- `lib/stores/versions.ts`
- `supabase/functions/send-test-email/**`

Tasks:

- Make save/update errors truthful in production; do not silently claim persistence when backend save failed.
- Ensure versions preserve tracking config and tracked links.
- Ensure rollback regenerates HTML and tracked link rows.
- Use production Resend verified domain/from address.
- Add install guide for Apple Mail, Gmail, Outlook, and copy HTML.
- Add test-email journey with animated asset and tracking verification.

Acceptance:

- User can save, install, test email, version, compare, and rollback without data loss.

### P1-006 Analytics V1 Completion

Confidence: GREEN 90%.

Files:

- `app/(tabs)/analytics/index.tsx`
- `lib/stores/analytics.ts`
- `lib/types/analytics.ts`
- `docs/contracts/analytics-reconciliation.md`
- `supabase/functions/analytics-summary/**`
- `supabase/functions/compute-daily-agg/**`
- `supabase/migrations/20260317000001_create_daily_signature_stats.sql`
- `workers/src/routes/pixel.ts`
- `workers/src/routes/click.ts`
- `workers/src/routes/banner.ts`
- `workers/src/routes/dynamic.ts`
- `supabase/migrations/*analytics*`

Tasks:

- Add timeseries endpoint/store/UI.
- Add breakdown by signature, link, banner, campaign, email client, device, geo.
- Add export endpoint with plan gating.
- Use `daily_signature_stats` as the dashboard read model; invoke `compute-daily-agg` before
  dashboard reads and fall back to raw event rows only on aggregate-read failure.
- Keep deduplication semantics for opens/clicks aligned with
  `docs/contracts/analytics-reconciliation.md`.
- Add privacy-aware recipient hashing and retention policy.

Acceptance:

- Dashboard totals reconcile with event rows within defined tolerance.
- Export works for entitled plans.

### P1-007 Banner Generation And Campaign Delivery Completion

Confidence: YELLOW 85%.

Files:

- `app/banner/create.tsx`
- `app/banner/[id].tsx`
- `app/(tabs)/banners/index.tsx`
- `app/campaign/create.tsx`
- `app/campaign/[id].tsx`
- `lib/stores/banners.ts`
- `lib/stores/campaigns.ts`
- `supabase/functions/generate-banner/**`
- `supabase/functions/generate-banner-copy/**`
- `supabase/functions/execute-campaigns/**`
- `workers/src/routes/banner.ts`

Tasks:

- Verify current Gemini image endpoint/model is production-supported.
- Add provider abstraction/fallback for banner generation.
- Add moderation/safety failure states.
- Add four-option variant UX with deterministic cleanup of rejected drafts.
- Add campaign scheduler timezone tests.
- Add campaign activation/revert verification against worker banner route.
- Add banner click tracking and conversion attribution.

Acceptance:

- User can generate banner, assign to signature, schedule campaign, and see tracked impressions/clicks without reinstall.

### P1-008 Dynamic Blocks Completion

Confidence: GREEN 88%.

Files:

- `app/dynamic/**`
- `lib/stores/dynamic-blocks.ts`
- `lib/html-generator/blocks/countdown.ts`
- `lib/html-generator/blocks/qr-code.ts`
- `workers/src/routes/dynamic.ts`
- `workers/src/routes/qr.ts`
- `workers/src/renderers/**`
- `supabase/functions/create-dynamic-block/**`

Tasks:

- Wire dynamic block assignment into signature config, not only DB row association.
- Ensure installed signature uses worker dynamic route.
- Add supported block types required by product promise: countdown, QR, testimonial, video thumbnail, scheduler, app download/status if claimed.
- Add TTL/cache invalidation controls.
- Log dynamic impressions consistently.
- Add unsupported type UX before server 501.

Acceptance:

- Dynamic blocks render from worker URLs in installed signatures and update on TTL without reinstall.

### P1-009 Automation Engine Completion

Confidence: GREEN 88%.

Files:

- `app/automations/index.tsx`
- `lib/stores/automations.ts`
- `lib/types/automation.ts`
- `supabase/functions/evaluate-automations/**`
- `supabase/functions/weekly-digest/**`
- `supabase/functions/agent-daily-brief/**`
- `app/notifications/index.tsx`

Tasks:

- Verify all seven rule types create, evaluate, trigger, notify, and log.
- Add manual execute endpoint if UI promises immediate run.
- Add automation audit log table and UI.
- Add channel dispatch: in-app notification, email digest, Slack/webhook where configured.
- Add backoff, idempotency, and last-trigger windows.

Acceptance:

- Analytics events can trigger visible recommendations/alerts with audit history.

### P1-010 Organization Command Center Completion

Confidence: YELLOW 85%.

Files:

- `app/org/index.tsx`
- `app/org/invite.tsx`
- `app/org/brand-kit.tsx`
- `lib/stores/organization.ts`
- `lib/types/organization.ts`
- `supabase/migrations/**org**`
- `supabase/functions/org-deploy/index.ts`
- `supabase/functions/org-invite/index.ts`
- `supabase/functions/org-compliance/index.ts`

Tasks:

- Replace direct invite row insert with invite lifecycle: token, email, accept/expire/revoke.
- Add org deploy endpoint for brand/signature rollout.
- Add compliance scanner that compares member signatures to brand kit.
- Add RBAC tests for owner, admin, department admin, member.
- Add department management and mass deploy UX.
- Add team analytics if advertised.

Acceptance:

- Admin can invite users, enforce brand kit, deploy updates, and view compliance without manual DB edits.

### P1-011 Integrations Completion

Confidence: YELLOW 80%.

Files:

- `app/integrations/index.tsx`
- `lib/stores/integrations.ts`
- `supabase/functions/oauth-callback/**`
- `supabase/functions/test-integration/**`
- `supabase/functions/sync-crm-events/**`
- `supabase/functions/check-calendar-events/**`

Tasks:

- Replace template OAuth client IDs with build/runtime config.
- Add OAuth state nonce, timestamp, PKCE where provider supports it.
- Encrypt stored provider tokens or document platform encryption and minimize token scope.
- Make provider tests real for HubSpot, Salesforce, Google Calendar, Slack/webhook, Zapier; unsupported providers must be hidden or marked unavailable.
- Add CRM event queue retries and dead-letter state.
- Add calendar-triggered campaign suggestion flow.

Acceptance:

- Each visible integration can connect, test, sync, error, retry, and disconnect.

### P1-012 Monetization And Plan Enforcement Completion

Confidence: YELLOW 85%.

Files:

- `app/paywall/index.tsx`
- `lib/services/revenuecat.ts`
- `lib/stores/plan.ts`
- `supabase/migrations/*plan*`
- `docs/APP_STORE_METADATA.md`

Tasks:

- Configure RevenueCat iOS products, offerings, and entitlements.
- Sync RevenueCat entitlement changes to Supabase profile/org plan.
- Enforce plan limits at DB/RLS/server level for signatures, banners, exports, dynamic blocks, campaigns, org features, and integrations.
- Add restore purchase success/error UX.
- Add App Store in-app purchase metadata and screenshots.

Acceptance:

- Paid tier gates are enforced even if UI is bypassed.
- App Store subscription products match paywall claims.

### P1-013 Notifications Completion

Confidence: GREEN 88%.

Files:

- `app/notifications/index.tsx`
- `lib/stores/notifications.ts`
- `supabase/functions/weekly-digest/**`
- `app/_layout.tsx`

Tasks:

- Register push permissions and token storage if push is launch scope.
- If push is not launch scope, remove push claims and use in-app/email only.
- Add notification preference persistence.
- Add notification list empty/loading/error/read states.

Acceptance:

- Automation/digest notifications reach user through configured channels and are visible in app.

### P1-014 AI Agent Completion

Confidence: YELLOW 80%.

Files:

- `app/agent/**`
- `lib/stores/agent-*`
- `lib/agent/**`
- `supabase/functions/agent-orchestrator/**`
- `supabase/functions/agent-daily-brief/**`

Tasks:

- Decide whether agent is launch-facing or hidden.
- If launch-facing, wire orchestrator and daily brief to app routes, normalize error envelopes, add tests, and add token/cost limits.
- If not launch-facing, remove/hide claims and routes.
- Add agent recommendation audit trail.

Acceptance:

- Agent either works end to end or is not marketed/shown as a production feature.

## P2 Release Polish And Quality Workstreams

### P2-001 Design System And Visual Polish

Confidence: GREEN 90%.

Files:

- `components/ui/**`
- `lib/constants/design.ts`
- `lib/constants/brand.ts`
- `app/**`

Tasks:

- Finish design token standardization.
- Fix hardcoded colors/spacing outside tokens.
- Validate loading, empty, error, success, disabled states for every route.
- Add motion only where it clarifies progression.
- Run accessibility pass: labels, contrast, touch targets, dynamic type.
- Replace any developer-built placeholder copy with polished product voice.

Acceptance:

- Every active screen feels intentionally designed and passes interaction-state checklist.

### P2-002 App Icon, Mascot, Splash, And Screenshots

Confidence: RED 65% for mascot art quality, GREEN 90% for implementation once asset exists.

Files:

- `assets/images/**`
- `ios/EmailSiggy/Images.xcassets/**`
- `docs/ops/IOS_ASSET_CHECKLIST.md`
- `docs/APP_STORE_METADATA.md`

Tasks:

- Finalize mascot-grade logo: cute stylized envelope character smoking a cigarette, friendly, cheeky, not clip art.
- Ensure smoking/cigarette treatment is reviewed for App Store metadata risk and age-rating implications before final use.
- Export app icon, splash, in-app header, and App Store marketing sizes.
- Generate screenshot matrix for required iPhone sizes with real UI and no overclaims.
- Ensure icon matches Apple asset requirements.

Acceptance:

- All App Store visual assets are present, correctly sized, and legally/product approved.

### P2-003 Performance And Reliability

Confidence: GREEN 88%.

Files:

- `app/**`
- `components/**`
- `lib/stores/**`
- `workers/src/**`
- `supabase/functions/**`

Tasks:

- Measure cold launch, setup, editor render, signature generation, banner generation latency, analytics summary latency.
- Reduce unnecessary re-renders in editor and lists.
- Add FlashList where lists can grow.
- Add worker cache headers and R2 metadata validation.
- Add Supabase indexes for analytics, campaigns, automation, org lookups.
- Add function timeout and retry policies.

Acceptance:

- iOS launch is under target on representative device.
- Editor remains responsive with large signatures.
- Worker routes return within expected latency.

### P2-004 Observability And Incident Readiness

Confidence: GREEN 85%.

Files:

- `lib/analytics/route-events.ts`
- `workers/src/utils/log-event.ts`
- `supabase/functions/**`
- `docs/ops/**`

Tasks:

- Add structured app events for onboarding, editor save, install, send test, banner assign, campaign activate, automation trigger.
- Add worker error metrics and route logs.
- Add Supabase function error codes and correlation IDs.
- Add release checklist and rollback playbooks.
- Define SLOs for tracking worker, edge functions, app launch, generation jobs.

Acceptance:

- Production incidents can be diagnosed without reproducing locally.

## P3 Documentation And Backlog Work

### P3-001 Linear/Backlog Import

Confidence: YELLOW 80%.

Tasks:

- Import each P0/P1/P2 item into Linear once issue creation is available.
- Use labels: `audit-critical`, `feature-complete`, `feature-new`, `ui-ux-polish`, `brand-identity`, `code-quality`, `performance`, `app-store-prep`, `infrastructure`, `needs-review`, `needs-skill-augmentation`.
- Include confidence, acceptance criteria, implementation prompt, dependencies, and complexity.
- Create dependency map issue mirroring this plan.

Acceptance:

- Every plan item has a corresponding backlog issue or documented reason it is intentionally not in Linear.

### P3-002 Public Documentation And Support

Confidence: GREEN 90%.

Files:

- `README.md`
- `docs/**`
- public website/legal/support pages

Tasks:

- Update README to shipped scope only.
- Add user install guides.
- Add support docs for tracking behavior, privacy, analytics, dynamic content, cancellation/deletion.
- Add internal runbooks for migrations, deploy, incident response, and App Store release.

Acceptance:

- User-facing docs do not overclaim and support the launched feature set.

## Sequential Execution Order

Do not skip ahead. Each phase closes with verification before the next begins.

### Phase 0: Baseline Hygiene And Build

1. Resolve duplicate artifacts.
2. Make app typecheck finish reliably.
3. Align Node/npm versions in local, CI, deploy workflow, EAS.
4. Fix native iOS pod/build reproducibility.
5. Run clean verification suite.

Exit gate:

- `npm run check:duplicate-artifacts`
- `npm run security:secrets`
- `npm run lint`
- `npm run format:check`
- `npm run typecheck`
- `npm run test:ci -- --runInBand`
- `cd workers && npm run typecheck`
- `npx expo-doctor`
- `npx expo run:ios`

### Phase 1: Core Signature IP

1. Make tracking default and durable.
2. Fix banner worker route assignment.
3. Add animated logo/signature engine.
4. Add HTML compatibility validator and snapshots.
5. Fix install/test email/version flows.

Exit gate:

- New signature has pixel and wrapped links.
- Animated signature test email renders with GIF and fallback.
- Banner in installed HTML uses `/b/:id`.
- Golden HTML snapshots pass.

### Phase 2: Runtime UX And Device Journey

1. Real-device route sweep.
2. Fix onboarding/setup/editor/install/navigation dead ends.
3. Fix settings/tab layout.
4. Complete interaction states and accessibility.
5. Add journey regression tests.

Exit gate:

- Onboarding -> setup -> editor -> install -> analytics route passes on simulator.
- No redbox/console runtime errors in critical journey.

### Phase 3: Backend Parity And Feature Completion

1. Verify remote Supabase migrations.
2. Complete analytics timeseries/export/breakdown.
3. Complete dynamic block insertion/update.
4. Complete automation execution/audit.
5. Complete org invite/deploy/compliance.
6. Complete integrations and token security.
7. Complete RevenueCat/server plan enforcement.

Exit gate:

- Every launch-facing feature has UI, server contract, RLS/security, tests, and docs.

### Phase 4: Production Ops And Compliance

1. Configure production EAS environment.
2. Configure Supabase and Cloudflare secrets.
3. Deploy workers/functions/migrations.
4. Replace legal docs and implement account deletion.
5. Finalize App Store metadata, screenshots, icon, age rating, privacy labels, subscriptions.

Exit gate:

- Production build succeeds.
- App Store Connect metadata is complete.
- Legal URLs resolve.
- Account deletion works.

### Phase 5: Release Candidate Validation

1. Run full test suite.
2. Run production build.
3. Submit to TestFlight.
4. Test TestFlight install on clean device.
5. Validate generated animated tracked signature from TestFlight app.
6. Validate worker analytics events in production.
7. Validate subscription purchase/restore in sandbox.
8. Validate account deletion and legal links.

Exit gate:

- Release candidate has no P0/P1 defects.
- Remaining P2/P3 work is explicitly non-blocking and not tied to marketed claims.

## Production Readiness Checklist

- [ ] Duplicate artifacts removed.
- [ ] App typecheck completes and passes.
- [ ] Worker typecheck passes.
- [ ] Lint, format, tests pass.
- [ ] iOS native build reproducible.
- [ ] EAS production build succeeds.
- [ ] Tracking default enabled for installable signatures.
- [ ] Tracked links upsert before install.
- [ ] Open pixel included in tracked signatures.
- [ ] Banner image uses worker `/b/:id` route.
- [ ] Dynamic blocks use worker routes in installed HTML.
- [ ] Animated logo engine exists.
- [ ] Animated GIF output optimized and durable.
- [ ] Static/MSO fallback exists.
- [ ] Send test email uses verified production domain.
- [ ] Analytics summary/timeseries/export reconcile with events.
- [ ] Automations create/evaluate/notify/audit.
- [ ] Campaign scheduler activates and reverts content.
- [ ] Org invite/deploy/compliance complete or hidden.
- [ ] Integrations use real OAuth config and secure token storage.
- [ ] RevenueCat entitlements sync to server plan.
- [ ] RLS enforces plan and ownership server-side.
- [ ] Legal docs are final, public, and linked in-app.
- [ ] Account deletion is implemented in-app.
- [ ] Privacy labels match actual collection/third-party processors.
- [ ] App Store screenshots and metadata match shipped features.
- [ ] App icon/mascot/splash assets final.
- [ ] Universal links/associated domains configured if claimed.
- [ ] TestFlight clean-device journey passes.
- [ ] Production worker and Supabase deployments are documented and reproducible.

## Known Open Questions

- Does the final mascot with a cigarette create age-rating, brand, or App Store review risk? This needs product/legal approval before final App Store assets.
- Which AI image provider/model is the production provider for `generate-banner` and `animate-logo` as of launch? Current Gemini image endpoint must be re-verified before release.
- Is the Agent feature launch-facing or hidden until the orchestrator is fully wired and cost-limited?
- Which integrations are guaranteed at launch versus hidden behind "coming soon"? Visible providers must work.
- What is the final analytics retention policy by plan and jurisdiction?
- What custom tracking domain will replace the workers.dev URL for production branding and deliverability?

## Immediate Next Implementation Slice

Start with Phase 0 only:

1. Clean duplicate artifacts safely by diffing canonical files.
2. Re-run app typecheck and stop any hanging stale typecheck process.
3. Fix native iOS pod/build reproducibility.
4. Run the full verification suite.
5. Only then implement Phase 1 tracking, banner worker routing, and animated signatures.
