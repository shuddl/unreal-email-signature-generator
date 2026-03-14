# Security Verification Checklist

This checklist is the release gate for security-sensitive changes across app, workers, and edge functions.

## 1) Secrets Hygiene (Local / CI / Runtime)

- Local:
  - `.env.example` contains placeholder values only.
  - No real credentials committed in repo history or working tree.
- CI:
  - Secrets are injected through CI secret storage only.
  - No secret values echoed in workflow logs.
- Runtime:
  - Supabase function secrets are set via `supabase secrets set`.
  - Missing required runtime secrets fail visibly (no hidden fallback credentials).

Reference policy: `docs/SECRETS_POLICY.md`.

## 2) Edge + Worker Error Envelope Contract

All auth-sensitive edge endpoints and active worker error paths must return a user-safe JSON envelope:

```json
{
  "error": "Human-readable message",
  "code": "MACHINE_READABLE_CODE"
}
```

Rules:
- `error` is safe for UI display and must not leak internal stack/provider detail.
- `code` is stable and machine-readable for telemetry and client branching.
- Internal unexpected failures use `code: "INTERNAL_ERROR"`.
- Route-level guards (method/auth/invalid body/not found) must also use this envelope.

Recommended baseline codes:
- `METHOD_NOT_ALLOWED`
- `UNAUTHORIZED`
- `INVALID_BODY`
- `INVALID_SIGNATURE_ID`
- `SIGNATURE_NOT_FOUND`
- `NOT_FOUND`
- `INTERNAL_ERROR`

Standardized in active runtime surface (2026-03-12):
- Workers: `index.ts` plus `upload`, `banner`, `dynamic`, `qr`, `signature-link` routes.
- Edge functions: `create-dynamic-block`, `enrich`, `evaluate-automations`, `execute-campaigns`, `generate-analytics-insights`, `generate-banner`, `generate-banner-copy`, `generate-signature`, `oauth-callback`, `resolve-ab-winner`, `sync-crm-events`, `test-integration`, `weekly-digest`.

## 3) Validation and Auth Checks

- Request body parsing is explicit and rejects malformed payloads.
- UUID identifiers are validated before DB operations.
- User-scoped operations require authenticated user context.
- Service-role access is used only where elevated reads/writes are required.

## 4) Verification Commands

Run before merge/release:

```bash
npm run security:secrets
npm run lint
npm run typecheck
npm run test:ci
```

For edge-function contract updates, also run targeted suites:

```bash
npm test -- --runInBand __tests__/edge-functions
```

## 5) Release Decision

- PASS: all checks above are green and no new security regressions are open.
- BLOCK: any missing secret policy control, non-standard auth error envelope on active routes/functions, or failing verification gate.
