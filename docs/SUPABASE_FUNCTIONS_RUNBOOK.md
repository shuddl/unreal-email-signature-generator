# Supabase Edge Functions Runbook (March 12, 2026)

This runbook defines the canonical deploy and secret workflow for the current Supabase edge-function surface.

## 1) Canonical Function Surface

Current function directories in `supabase/functions/`:

- `agent-daily-brief`
- `agent-orchestrator`
- `analytics-summary`
- `animate-logo`
- `check-calendar-events`
- `compute-daily-agg`
- `create-dynamic-block`
- `delete-account`
- `enrich`
- `enrich-contact`
- `evaluate-automations`
- `execute-campaigns`
- `generate-analytics-insights`
- `generate-banner`
- `generate-banner-copy`
- `generate-signature`
- `oauth-callback`
- `resolve-ab-winner`
- `send-test-email`
- `sync-crm-events`
- `test-integration`
- `weekly-digest`

Reference parity inventory: `docs/EDGE_FUNCTION_PARITY_MATRIX.md`.

## 2) Secret Inventory

| Secret | Used By | Required |
| --- | --- | --- |
| `SUPABASE_URL` | Most functions | Yes |
| `SUPABASE_ANON_KEY` | User-auth functions | Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Service/admin queries; `delete-account` (admin user delete) | Yes for functions that perform elevated DB ops |
| `CRON_SECRET` | `weekly-digest`, `execute-campaigns` | Required for least-privilege scheduled invocation |
| `COMPUTE_DAILY_AGG_SECRET` | `compute-daily-agg` | Required for scheduled aggregate recomputation; app-auth calls do not need it |
| `ANTHROPIC_API_KEY` | `generate-signature`, `generate-analytics-insights`, `generate-banner-copy`, `agent-orchestrator` | Required for AI-assisted behavior |
| `GEMINI_API_KEY` | `generate-banner`, `animate-logo` | Required for banner + animated-logo generation |
| `RESEND_API_KEY` | `send-test-email`, `weekly-digest` | Required for outbound email; `weekly-digest` still creates in-app notifications when absent |
| `WORKER_BASE_URL` | `generate-banner`, `animate-logo` | Required for worker upload handoff |
| `UPLOAD_SECRET` | `generate-banner`, `animate-logo` (must match Worker upload route secret) | Required for banner/logo upload |
| `HUBSPOT_CLIENT_ID` / `HUBSPOT_CLIENT_SECRET` | `oauth-callback` | Required for HubSpot OAuth |
| `SALESFORCE_CLIENT_ID` / `SALESFORCE_CLIENT_SECRET` | `oauth-callback` | Required for Salesforce OAuth |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | `oauth-callback`, `check-calendar-events` | Required for Google OAuth/calendar flows |

## 3) One-Time CLI Setup

```bash
supabase login
supabase link --project-ref <project_ref>
```

## 4) Set/Rotate Secrets

```bash
supabase secrets set \
  SUPABASE_URL=https://<project_ref>.supabase.co \
  SUPABASE_ANON_KEY=<anon_key> \
  SUPABASE_SERVICE_ROLE_KEY=<service_role_key> \
  ANTHROPIC_API_KEY=<anthropic_key> \
  GEMINI_API_KEY=<gemini_key> \
  RESEND_API_KEY=<resend_key> \
  CRON_SECRET=<cron_secret> \
  COMPUTE_DAILY_AGG_SECRET=<analytics_cron_secret> \
  WORKER_BASE_URL=https://<worker_domain>.workers.dev \
  UPLOAD_SECRET=<shared_upload_secret> \
  HUBSPOT_CLIENT_ID=<hubspot_client_id> \
  HUBSPOT_CLIENT_SECRET=<hubspot_client_secret> \
  SALESFORCE_CLIENT_ID=<salesforce_client_id> \
  SALESFORCE_CLIENT_SECRET=<salesforce_client_secret> \
  GOOGLE_CLIENT_ID=<google_client_id> \
  GOOGLE_CLIENT_SECRET=<google_client_secret>
```

## 5) Deploy All Functions

```bash
for fn in \
  agent-daily-brief agent-orchestrator analytics-summary animate-logo check-calendar-events \
  compute-daily-agg create-dynamic-block delete-account enrich enrich-contact \
  evaluate-automations execute-campaigns generate-analytics-insights generate-banner \
  generate-banner-copy generate-signature oauth-callback resolve-ab-winner send-test-email \
  sync-crm-events test-integration weekly-digest; do
  supabase functions deploy "$fn"
done
```

To deploy one function:

```bash
supabase functions deploy <function_name>
```

## 6) Verification Checklist

1. Confirm local quality gates pass:
   - `npm run lint`
   - `npm run typecheck`
   - `npm test -- --runInBand`
2. Confirm function list is present:
   - `supabase functions list`
3. Validate cron-linked functions are deployed:
   - `weekly-digest`
   - `execute-campaigns`
4. Re-run parity docs check:
   - ensure `docs/EDGE_FUNCTION_PARITY_MATRIX.md` and `docs/FEATURE_STATUS_MATRIX.md` match runtime surface.

## 7) Operational Notes

- Keep `UPLOAD_SECRET` synchronized between Supabase secrets and Worker secrets.
- Do not commit real credential values to repository files.
- If a required secret is missing, fail deploy/invocation visibly; do not add hidden fallback credentials.
- Any endpoint naming or contract changes must be reflected in:
  - `README.md` section 5.3
  - `docs/EDGE_FUNCTION_PARITY_MATRIX.md`
  - `docs/FEATURE_STATUS_MATRIX.md`

## 8) Canonical Error Envelope (Auth-Safe)

For auth-sensitive and validation-sensitive failure paths, edge functions should return:

```json
{
  "error": "Human-readable message",
  "code": "MACHINE_READABLE_CODE"
}
```

Current critical-path examples aligned with this contract:

- `send-test-email` (`METHOD_NOT_ALLOWED`, `UNAUTHORIZED`, `INVALID_BODY`, `INVALID_SIGNATURE_ID`, `SIGNATURE_NOT_FOUND`, `EMAIL_DELIVERY_FAILED`, `INTERNAL_ERROR`)
- `analytics-summary` (`METHOD_NOT_ALLOWED`, `UNAUTHORIZED`, `INVALID_BODY`, `INVALID_SIGNATURE_ID`, `INVALID_DAYS_RANGE`, `SIGNATURE_NOT_FOUND`, `INTERNAL_ERROR`)

Primary release checklist reference: `docs/SECURITY_VERIFICATION_CHECKLIST.md`.
