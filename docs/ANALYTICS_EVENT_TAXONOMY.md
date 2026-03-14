# Auth + Setup Event Taxonomy

This document defines non-PII analytics events emitted from auth/setup onboarding flows.

## Constraints

- No raw PII in payloads (no email, name, token, or provider response bodies).
- `errorCode` must be normalized categories only.
- Event naming is stable and lowercase snake-case.

## Event List

### Login
- `auth_login_view`
- `auth_login_submit`
- `auth_login_success`
- `auth_login_failure`

### Signup
- `auth_signup_view`
- `auth_signup_submit`
- `auth_signup_success`
- `auth_signup_failure`

### Forgot Password
- `auth_forgot_password_view`
- `auth_forgot_password_submit`
- `auth_forgot_password_success`
- `auth_forgot_password_failure`

### Setup Start
- `setup_start_view`
- `setup_start_submit`
- `setup_start_success`
- `setup_start_failure`
- `setup_start_skip`

### Setup Review
- `setup_review_view`
- `setup_review_submit`
- `setup_review_success`
- `setup_review_failure`
- `setup_review_skip`

## Allowed Optional Fields

- `method`: `password | apple | enrichment | manual`
- `errorCode`: normalized category (`validation`, `invalid_credentials`, `email_not_confirmed`, `rate_limited`, `network`, `unknown`, etc.)

## Source

Emitter implementation: `lib/analytics/onboarding-events.ts`
