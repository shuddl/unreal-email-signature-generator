# Critical Path Testing

## Scope

This test harness validates the launch-critical journey:

1. onboarding completion
2. signature creation
3. install flow (copy + send test email)
4. worker event logging (open + click)
5. analytics summary visibility
6. expired-session auth failure handling (install + analytics)
7. degraded backend failure handling (install + analytics)

Primary test:
- `__tests__/critical-path/onboarding-signature-install-analytics.e2e.test.tsx`

Covered scenarios in that suite:
- happy path: onboarding -> signature -> install -> analytics
- auth negative path: missing/expired session returns deterministic `Not authenticated` errors
- backend negative path: invoke failures surface deterministic error states without hanging loaders

## Run Locally

Run only the critical-path harness:

```bash
npm test -- --runInBand __tests__/critical-path/onboarding-signature-install-analytics.e2e.test.tsx
```

Run full CI-style test command (produces JSON report):

```bash
npm run test:ci
```

Report output:
- `reports/jest-results.json`

## CI Behavior

The CI workflow runs:

1. `npm run test:ci`
2. uploads `reports/jest-results.json` as artifact `jest-results` (always)

This gives deterministic pass/fail with failure context attached to workflow runs.

## Troubleshooting

If onboarding assertions fail:
- verify `expo-router` mock wiring in the test file (`mockReplace` calls).

If install assertions fail:
- verify signature store contains HTML before `copySignatureHTML`.
- verify mocked session exists (`supabase.auth.getSession`).

If analytics assertions fail:
- verify worker event `fetch` interception captures `analytics_events` POST payloads.
- verify signature filter is set before `loadSummary()`.

If auth negative-path assertions fail:
- verify mocked `supabase.auth.getSession` session override is set to `null` for that test.
- verify install/analytics stores are reset in `beforeEach`.

If degraded backend assertions fail:
- verify mocked `supabase.functions.invoke` error map is set for `send-test-email` and/or `analytics-summary`.
- verify assertions check both error field and loading flag reset (`false`).
