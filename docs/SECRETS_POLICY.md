# Secrets Policy

This document defines how secret material is handled in Email Siggy across local development, CI, and runtime environments.

## 1) Classification Matrix

| Class | Examples | Allowed Storage | Forbidden Storage |
| --- | --- | --- | --- |
| Public config | `EXPO_PUBLIC_*`, public Worker URL | `.env.example`, app config, docs | None (still avoid accidental production-only values) |
| Runtime secrets | `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, OAuth client secrets, `UPLOAD_SECRET` | Supabase secrets, Cloudflare secret bindings, CI secret store | Git-tracked files, `.env.example`, issue comments, logs |
| Access tokens | temporary API/JWT/session tokens | Ephemeral local process env, secure CI secret context | Git-tracked files, screenshots, plaintext docs |

## 2) Required Controls

- `.env.example` must contain placeholders only.
- EAS Build profiles must use named environments (`development`, `preview`, `production`) instead of committing production values in `eas.json`.
- `EXPO_PUBLIC_*` values are client-readable after bundling. They may use EAS `plain text` or `sensitive` visibility for build hygiene, but must never be treated as server secrets.
- Supabase Edge Function secrets belong in `supabase secrets`; Cloudflare Worker secrets belong in Worker secret bindings. Do not duplicate server secrets into EAS unless an EAS job itself needs them.
- Secret scanning is enforced by `npm run security:secrets`.
- CI must fail on detected unapproved secret-like patterns.
- Runtime services must fail visibly when required secrets are missing.

## 3) Exception Process

Any secret-scan exception must be time-boxed and explicit in `scripts/secret-scan-allowlist.json`.

Each entry must include:

- `id` (stable identifier)
- `pathRegex`
- `lineRegex`
- `owner`
- `expiresOn` (`YYYY-MM-DD`)
- `reason`

Expired exceptions fail CI and must be removed or renewed.

## 4) Verification Commands

```bash
npm run security:secrets
npm run lint
npm run typecheck
npm run test:ci
```
