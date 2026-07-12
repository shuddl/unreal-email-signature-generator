# Edge Function Parity Matrix (2026-07-12)

> 2026-06-05 update: `animate-logo` and `delete-account` are now implemented
> (code + contract tests). Both are pending first-deploy validation (their
> Gemini/imagescript and service-role admin paths run only in Deno).
>
> 2026-07-12 update: dashboard reconciliation now flows through
> `compute-daily-agg` -> `daily_signature_stats`, with raw-event fallback in
> `lib/stores/analytics.ts`. `analytics-summary` remains as a legacy direct
> endpoint but is no longer the dashboard total source.

## Scope
- Code truth: `supabase/functions/**/index.ts`
- Frontend invocation surface: `lib/stores/**`
- Scheduled invocation surface: `supabase/migrations/**` cron jobs
- Declared contract surface: `README.md` section "5.3 API Endpoints"
- Test surface: `__tests__/edge-functions/**`

## 1) Implemented Function Inventory (Code Truth)

| Function | Runtime Driver | Auth Pattern | Edge Test |
| --- | --- | --- | --- |
| `agent-daily-brief` | Unreferenced (no app/cron callsite) | Service-role env | None |
| `agent-orchestrator` | Unreferenced (no app/cron callsite) | Service-role env | None |
| `analytics-summary` | Legacy direct endpoint (no current app callsite) | User auth + service-role query | `analytics-summary-dedup.test.ts`, `analytics-summary-contracts.test.ts` |
| `animate-logo` | App (`lib/stores/animated-logo.ts`) | User auth + R2 upload (Gemini) | `animate-logo-contracts.test.ts` |
| `check-calendar-events` | App (`lib/stores/integrations.ts`) | User auth + service-role query | `check-calendar-events.test.ts` |
| `compute-daily-agg` | App (`lib/stores/analytics.ts`), cron-ready | User-auth scoped app call or `COMPUTE_DAILY_AGG_SECRET` cron call + service-role write | `compute-daily-agg-contract.test.ts` |
| `create-dynamic-block` | App (`lib/stores/dynamic-blocks.ts`) | User auth | `create-dynamic-block.test.ts` |
| `delete-account` | App (`lib/stores/account.ts`) | User auth + service-role admin delete | `delete-account-contracts.test.ts` |
| `enrich` | App (`lib/stores/enrichment.ts`) | User auth + service-role query | `enrich.test.ts` |
| `enrich-contact` | App (`lib/stores/integrations.ts`) | User auth | `enrich-contact.test.ts` |
| `evaluate-automations` | App (`lib/stores/automations.ts`) | User auth + service-role query | `evaluate-automations.test.ts` |
| `execute-campaigns` | Cron (`/functions/v1/execute-campaigns`) | Exact service-role bearer or dedicated cron-secret bearer | `execute-campaigns.test.ts` |
| `generate-analytics-insights` | App (`lib/stores/analytics-insights.ts`) | User auth + service-role query | `generate-analytics-insights.test.ts` |
| `generate-banner` | App (`lib/stores/banners.ts`) | User auth | `generate-banner-gemini.test.ts` |
| `generate-banner-copy` | App (`lib/stores/banners.ts`) | User auth | `generate-banner-copy.test.ts` |
| `generate-signature` | App (`lib/stores/ai-signature-generator.ts`) | User auth + service-role query | `generate-signature.test.ts` |
| `oauth-callback` | App (`lib/stores/integrations.ts`) | User auth + service-role query | `oauth-callback.test.ts` |
| `resolve-ab-winner` | App (`lib/stores/banners.ts`) | User auth + service-role query | `resolve-ab-winner.test.ts` |
| `send-test-email` | App (`lib/stores/install.ts`) | User auth | `send-test-email.test.ts` |
| `sync-crm-events` | App (`lib/stores/integrations.ts`) | User auth | `sync-crm-events.test.ts` |
| `test-integration` | App (`lib/stores/integrations.ts`) | User auth | `test-integration.test.ts` |
| `weekly-digest` | Cron (`/functions/v1/weekly-digest`) | User auth for ad hoc calls + exact service-role or cron-secret bearer for batch | `weekly-digest.test.ts` |

### Inventory Totals
- Implemented functions: `22`
- Active runtime functions (app + cron): `19`
- Implemented but currently unreferenced: `3` (`agent-daily-brief`, `agent-orchestrator`, `analytics-summary`)
- Edge functions with direct edge tests: `20/22`

## 2) README API Contract Parity (`README.md` 5.3)

| README Endpoint | Code Mapping | Status |
| --- | --- | --- |
| `POST /functions/v1/generate-html` | No exact endpoint; nearest behavior appears in `generate-signature` | Partial / renamed |
| `POST /functions/v1/generate-html-batch` | No implementation | Missing |
| `POST /functions/v1/generate-banner` | `generate-banner` | Exact |
| `POST /functions/v1/approve-banner` | No implementation | Missing |
| `POST /functions/v1/enrich-profile` | No exact endpoint; nearest behavior in `enrich` | Partial / renamed |
| `POST /functions/v1/enrich-company` | No exact endpoint; partial overlap with `enrich-contact` | Partial / renamed |
| `GET /functions/v1/check-enrichment` | No implementation | Missing |
| `POST /functions/v1/animate-logo` | `animate-logo` | Exact |
| `GET /functions/v1/analytics/summary` | `analytics-summary` legacy endpoint; dashboard totals now use `compute-daily-agg` + `daily_signature_stats` | Exact / legacy |
| `GET /functions/v1/analytics/timeseries` | No implementation | Missing |
| `GET /functions/v1/analytics/breakdown` | No implementation | Missing |
| `GET /functions/v1/analytics/team` | No implementation | Missing |
| `POST /functions/v1/analytics/export` | No implementation | Missing |
| `POST /functions/v1/analytics/digest` | No exact endpoint; nearest behavior appears in `weekly-digest` | Partial / renamed |
| `POST /functions/v1/campaigns/create` | No implementation | Missing |
| `POST /functions/v1/campaigns/evaluate` | No exact endpoint; nearest behavior in `execute-campaigns` | Partial / renamed |
| `POST /functions/v1/automations/evaluate` | No exact endpoint; nearest behavior in `evaluate-automations` | Partial / renamed |
| `POST /functions/v1/automations/execute` | No implementation | Missing |
| `POST /functions/v1/org/deploy` | No implementation | Missing |
| `POST /functions/v1/org/invite` | No implementation | Missing |
| `GET /functions/v1/org/compliance` | No implementation | Missing |
| `POST /functions/v1/integrations/push-event` | No exact endpoint; nearest behavior in `sync-crm-events` | Partial / renamed |
| `POST /functions/v1/integrations/sync` | No exact endpoint; nearest behavior in `check-calendar-events` | Partial / renamed |
| `POST /functions/v1/extract-brand` | No implementation | Missing |
| `POST /functions/v1/generate-qr` | No implementation | Missing |
| `POST /functions/v1/send-test-email` | `send-test-email` | Exact |

### Contract Summary
- Exact parity with README route names: `4/26`
- Partial parity via renamed or split behavior: `8/26`
- Missing against README claims: `14/26`

## 3) Function Secret and Env Requirements (Observed)

`ANTHROPIC_API_KEY`, `COMPUTE_DAILY_AGG_SECRET`, `GEMINI_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `HUBSPOT_CLIENT_ID`, `HUBSPOT_CLIENT_SECRET`, `RESEND_API_KEY`, `SALESFORCE_CLIENT_ID`, `SALESFORCE_CLIENT_SECRET`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL`, `UPLOAD_SECRET`, `WORKER_BASE_URL`

## 4) DRA-159 Contract Standardization Status (2026-03-12)

- Worker route contract is now standardized on `{ "error": string, "code": string }` for active error paths:
  - `workers/src/index.ts` (`/assets/*` not-found, route fallthrough, env guards)
  - `workers/src/routes/upload.ts`
  - `workers/src/routes/banner.ts`
  - `workers/src/routes/dynamic.ts`
  - `workers/src/routes/qr.ts`
  - `workers/src/routes/signature-link.ts`
- Active edge functions now use auth-safe JSON envelopes with stable codes and explicit request validation on entry:
  - `compute-daily-agg`, `create-dynamic-block`, `enrich`, `evaluate-automations`, `execute-campaigns`, `generate-analytics-insights`, `generate-banner`, `generate-banner-copy`, `generate-signature`, `oauth-callback`, `resolve-ab-winner`, `sync-crm-events`, `test-integration`, `weekly-digest`.
- Verification evidence for this pass is green:
  - `npm run typecheck` (app)
  - `npm run typecheck` (worker)
  - `npm run test:ci`
  - `npm run security:secrets`
- Residual gap:
  - `supabase/functions/agent-orchestrator/index.ts` is currently unreferenced in app/cron paths and still uses legacy envelope responses without `code`.

## 5) Recommended Next Actions

1. DRA-136: choose one canonical API strategy and apply globally:
   - Option A: implement endpoint aliases for README route names.
   - Option B: keep current function names and update all docs/contracts to match code.
2. DRA-144: reconcile README 5.3 endpoint table to canonical names and mark deferred endpoints explicitly.
3. DRA-142: active runtime edge-function surface now has direct contract coverage (`19/19` active functions).
   - Remaining untested functions are currently unreferenced: `agent-daily-brief`, `agent-orchestrator`.
4. DRA-159 follow-up: either normalize unreferenced functions (`agent-orchestrator`, `agent-daily-brief`) to the same envelope or formally deprecate/remove them.
5. DRA-146 security hardening can treat active runtime auth/error envelope standardization as complete, then focus on remaining secret/rotation and operational controls.
