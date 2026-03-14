# Development Runbook

This runbook defines the local setup and verification loop for Email Siggy.

## Runtime Baseline

- Node: `22.15.0` (pinned in `.nvmrc`)
- npm: `11.x`

## Install

```bash
nvm use
npm ci
```

If `nvm` is unavailable, install Node `22.15.0` directly and run `npm ci`.

## Keep Frontend Visible During Development

Use one terminal for app runtime and another for checks.

```bash
npm run ios
```

Alternative targets:

```bash
npm run start
npm run web
```

## Deterministic Verification Commands

Run these before each merge:

```bash
npm run security:secrets
npm run lint
npm run format:check
npm run typecheck
npm test -- --runInBand
```

Security release gate:

```bash
npm run test:ci
```

Reference checklist: `docs/SECURITY_VERIFICATION_CHECKLIST.md`.
Secret policy reference: `docs/SECRETS_POLICY.md`.

## Current Expected State (March 12, 2026)

- Toolchain commands execute deterministically.
- Branch quality gates are expected to run clean on errors (warnings may still exist and are tracked separately).

## CI Contract

GitHub Actions workflow: `.github/workflows/ci.yml`

CI enforces:

- Dependency install via `npm ci`
- `lint`, `format:check`, `typecheck`, and `test:ci`
- Worker typecheck under `workers/`
