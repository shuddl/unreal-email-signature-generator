# Phase 0: Project Setup Design

**Date:** 2026-02-20
**Status:** Approved
**Author:** Spencer + Claude Code

## Summary

Scaffold the Email Siggy iOS app as a single Expo project with colocated Supabase backend and Cloudflare Workers. Deploy the full database schema upfront. Configure EAS Build + GitHub Actions for CI/CD. Deliver a working app shell with auth and tab navigation.

## Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Project structure | Single Expo project (Approach B) | Simpler for solo dev. Supabase CLI expects root-level `/supabase`. Easy to extract later. |
| Database scope | Full schema upfront | Avoids migration churn. All tables, indexes, and RLS policies in one migration. |
| UI framework | React Native Paper | PRD specification. Material Design base, stable, well-documented. |
| CI/CD | EAS Build + GitHub Actions | Standard Expo workflow. EAS handles iOS builds, GH Actions handles lint/test/deploy. |
| External accounts | All exist | Supabase, Cloudflare, RevenueCat, Apple Developer all ready. |

## 1. Project Structure

```
email-signature-generator-analytics-too-ios/
├── app/                          # Expo Router screens
│   ├── (auth)/                   # Auth group (login, signup, forgot-password)
│   ├── (tabs)/                   # Main tab navigation
│   │   ├── signatures/           # Signature list + editor
│   │   ├── analytics/            # Analytics dashboard
│   │   ├── banners/              # Banner management
│   │   └── settings/             # User/org settings
│   ├── _layout.tsx               # Root layout (providers, auth guard)
│   └── index.tsx                 # Entry redirect
├── components/                   # Reusable UI components
│   ├── ui/                       # Generic (Button, Card, Modal)
│   └── signatures/               # Signature-specific components
├── lib/                          # Business logic & utilities
│   ├── supabase.ts               # Supabase client singleton
│   ├── types/                    # Shared TypeScript types
│   │   ├── database.ts           # Auto-generated from Supabase
│   │   ├── signature.ts          # Signature & block types
│   │   └── index.ts              # Re-exports
│   ├── stores/                   # Zustand stores
│   │   ├── auth.ts
│   │   ├── signatures.ts
│   │   └── ui.ts
│   ├── hooks/                    # Custom React hooks
│   └── constants/                # App constants, theme, config
├── supabase/                     # Supabase CLI project
│   ├── migrations/               # SQL migrations (full schema)
│   ├── functions/                # Edge Functions
│   ├── seed.sql                  # Dev seed data
│   └── config.toml               # Supabase local config
├── workers/                      # Cloudflare Workers
│   ├── src/
│   │   ├── index.ts              # Router: /o, /c, /b, /dyn, /qr
│   │   ├── routes/
│   │   │   ├── pixel.ts          # Open tracking pixel
│   │   │   ├── click.ts          # Click redirect
│   │   │   ├── banner.ts         # Banner serving from R2
│   │   │   ├── dynamic.ts        # Dynamic block rendering
│   │   │   └── qr.ts             # QR code generation
│   │   └── lib/
│   │       ├── supabase.ts       # Supabase client for Workers
│   │       └── types.ts          # Shared types
│   ├── wrangler.toml             # R2, KV bindings, env vars
│   └── package.json
├── assets/                       # Static assets (images, fonts)
├── docs/plans/                   # Design docs
├── app.json                      # Expo config
├── eas.json                      # EAS Build config
├── tsconfig.json
├── package.json
├── .env.example
└── .github/workflows/
    ├── ci.yml                    # Lint + test on PR
    └── deploy.yml                # EAS build + deploy on main push
```

## 2. Dependencies

### Production

| Package | Purpose |
|---------|---------|
| `expo` ~52 | Framework |
| `expo-router` ~4 | File-based navigation |
| `react-native-paper` | UI components |
| `zustand` | State management |
| `@supabase/supabase-js` | Supabase client |
| `react-native-url-polyfill` | URL polyfill for Supabase on RN |
| `expo-secure-store` | Secure token storage |
| `expo-image` | Performant images |
| `expo-web-browser` | OAuth flows |
| `react-native-purchases` | RevenueCat SDK |
| `react-native-reanimated` | Animations |
| `react-native-gesture-handler` | Gesture support |

### Dev

| Package | Purpose |
|---------|---------|
| `typescript` | Type safety |
| `jest` + `@testing-library/react-native` | Testing |
| `eslint` + `prettier` | Code quality |
| `supabase` (CLI) | Local dev |
| `wrangler` | Workers dev |

### Intentionally deferred

CRM SDKs, image generation libs, enrichment APIs, push notifications. Added as their phases begin.

## 3. Database Schema

Single migration deploys all tables. Schema matches PRD Section 5.2.

### Core
- **profiles** — extends auth.users (display_name, avatar_url, job_title, company, phone, website, subscription_tier, revenuecat_id)
- **organizations** — name, domain, logo_url, brand_colors JSONB, settings JSONB
- **org_members** — user_id, org_id, role (owner/admin/editor/viewer)
- **departments** — org_id, name

### Signatures
- **signatures** — user_id, org_id, name, blocks JSONB[], template_id, layout, is_active, install_count
- **signature_versions** — signature_id, version, blocks JSONB, html_cache
- **tracked_links** — signature_id, original_url, tracking_url, click_count
- **templates** — name, category, blocks JSONB, thumbnail_url, is_premium

### Banners & Campaigns
- **banners** — user_id, signature_id, prompt, image_url, cta_url, cta_text, impressions, clicks, is_ab_test, variant
- **campaigns** — user_id, org_id, name, type, schedule JSONB, start_date, end_date, target_scope
- **dynamic_blocks** — user_id, type, config JSONB, cdn_url

### Analytics
- **analytics_events** — event_type, signature_id, user_id, link_id, banner_id, metadata JSONB, geo, device, client, created_at
- **analytics_daily** — materialized view (signature_id, date, opens, clicks, impressions)
- **automation_rules** — user_id, trigger JSONB, action JSONB, is_enabled
- **notifications** — user_id, type, channel, payload JSONB, sent_at

### Integrations
- **integrations** — user_id, org_id, provider, encrypted_credentials, config JSONB

### RLS Pattern

Every table:
1. Users read/write own rows (`auth.uid() = user_id`)
2. Org members read org data based on role
3. Admins/owners write org data
4. Service role bypasses for edge functions

### Key Indexes
- `analytics_events`: (user_id, created_at), (signature_id, event_type), (created_at)
- `signatures`: (user_id, is_active)
- `banners`: (signature_id, is_ab_test)

## 4. Cloudflare Workers

Single worker with route-based dispatch. Phase 0 deploys stubs; real logic ships in later phases.

| Route | Purpose | Ships in |
|-------|---------|----------|
| `GET /o/:hash` | Open tracking pixel (1x1 GIF) | Phase 1 |
| `GET /c/:hash` | Click redirect with tracking | Phase 1 |
| `GET /b/:id` | Banner image from R2 | Phase 4 |
| `GET /dyn/:id` | Dynamic block rendering | Phase 8 |
| `GET /qr/:id` | QR code generation | Phase 8 |
| `GET /health` | Health check | Phase 0 |

Bindings: R2 bucket (assets), KV namespace (block configs), environment variables (Supabase URL, service key).

## 5. CI/CD

### `ci.yml` (on PR)
1. ESLint + Prettier check
2. TypeScript type check
3. Jest unit tests
4. Supabase migration validation

### `deploy.yml` (on push to main)
1. EAS Build trigger (iOS)
2. `wrangler deploy` (Cloudflare Workers)
3. `supabase db push` (migrations)

### EAS profiles
- **development** — internal distribution, debug
- **preview** — internal distribution, release
- **production** — App Store submission

### Environment variables
```
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=
REVENUECAT_API_KEY=
CLOUDFLARE_ACCOUNT_ID=
CLOUDFLARE_WORKER_URL=
```

Secrets (service role key, Cloudflare API token) in GitHub Actions secrets and EAS secrets only.

## 6. App Shell & Navigation

### Root layout
- Supabase auth provider
- React Native Paper theme provider
- Zustand store hydration
- Auth guard (redirect to login if unauthenticated)
- Splash screen management

### Auth screens
- `login.tsx` — Email/password + Apple Sign-In
- `signup.tsx` — Registration
- `forgot-password.tsx` — Password reset

### Main tabs
- **Signatures** — list + create/edit
- **Analytics** — dashboard (stub)
- **Banners** — management (stub)
- **Settings** — profile, subscription, org

### Theme ("Opulent Precision")
- Background: `#0A1628` (deep navy)
- Surface: `#FFFFFF`
- Primary: `#2563EB` (electric blue)
- Analytics accent: `#F59E0B` (warm amber)
- Typography: SF Pro (iOS system)
- Grid: 8px spacing
- Cards: 12px border radius
- Buttons: 8px border radius

## Phase 0 Deliverables

After Phase 0 is complete:

1. Expo app launches on iOS simulator
2. Auth works (signup, login, logout, Apple Sign-In)
3. Tab navigation renders with placeholder screens
4. Full database schema deployed to Supabase with RLS
5. Cloudflare Worker deployed with health check endpoint
6. CI runs lint, types, and tests on PRs
7. EAS Build configured for dev/preview/production profiles
8. `.env.example` documents all required environment variables
