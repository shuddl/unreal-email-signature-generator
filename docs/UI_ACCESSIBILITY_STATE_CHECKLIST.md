# UI Accessibility and State Checklist

Use this checklist before merging any user-facing route or major component.

## Runtime

- Keep the active frontend visible locally while implementing within reason:
  - `npm run ios` for iOS-first validation
  - `npm run start` only as a fallback shell/runtime check
- Validate the touched route in the real runtime, not only in tests.

## Required Interaction States

- Loading: the route or component explains what is happening.
- Empty: the route explains why there is no data and offers a next step.
- Error: the failure is human-readable and recoverable.
- Success: the user gets clear confirmation when an action completes.
- Disabled: the reason a control is disabled is visible from the current screen.

## Accessibility

- Touch targets are at least `44pt` high for tappable controls.
- Primary controls have explicit accessibility labels when copy alone is ambiguous.
- Inputs expose clear labels, keyboard intent, and autocomplete hints where relevant.
- Status and recovery messaging is visible inline instead of relying on transient alerts.
- Color is never the only signal for success, warning, or failure.

## Copy and UX Quality

- Error copy explains what failed and what to do next.
- Empty states route users forward instead of dead-ending.
- Success states confirm the effect, not just that a button was pressed.
- Disabled guidance explains the unmet requirement in plain language.
- Route copy matches the product voice: direct, confident, and low-friction.

## Verification

- Add or update focused screen tests for the touched states.
- Run:

```bash
npm run lint
npm run typecheck
npm test -- --runInBand
```

- If the work affects auth, onboarding, install, paywall, or profile flows, include targeted route tests in the same pass.
