# AGENTS.md

## Email Siggy Agent Operating Guide

Purpose: define the skills, planning model, and delivery sequence needed to build Email Siggy from the PRD with strict parity between UI/UX and server-side development.

---

## 1) Product North Star and Non-Negotiables

- Build the best-in-class email signature platform for iOS first (React Native + Expo), then web, then Android.
- Every major feature must ship with:
  - A polished user-facing experience (editor, setup, analytics, org controls), and
  - Complete backend capability (data model, APIs, workers, automation, telemetry, and security).
- Cross-client email rendering is core IP:
  - Table-based HTML only
  - Inline styles only
  - MSO conditional support
  - Tracking and link wrapping by default
- Dynamic updates without reinstall are mandatory for banners and dynamic blocks.
- Analytics must not be passive; analytics must trigger actions.

---

## 2) Skills to Add (Required Capability Matrix)

Each skill below is required for the PRD scope and should be represented in planning, staffing, and review.

| Skill Domain | Why It Is Needed | Core Outputs |
|---|---|---|
| Product strategy and monetization | Hit MRR targets and tier differentiation | Pricing gates, conversion hypotheses, funnel metrics |
| UX research and information architecture | Serve solo users, teams, and creators with low setup friction | Persona flows, journey maps, IA for tabs/modals/editor |
| Mobile UI engineering (React Native + Expo) | iOS-first execution with fast iteration | App shell, tab flows, editor UI, onboarding, paywall |
| Design systems and motion | "Opulent Precision" visual language and consistency | Tokens, components, states, animations, accessibility |
| Email HTML rendering engineering | Hard compatibility problem and product moat | HTML generator, template/layout renderer, client compatibility rules |
| Backend platform (Supabase/Postgres/Edge Functions) | Durable data and feature APIs | Schema, RLS, edge functions, migrations, batch jobs |
| Cloudflare Workers and edge architecture | Tracking, redirects, dynamic images, low latency | Pixel/click workers, banner serving, dynamic block renderer |
| AI creative systems (banner generation) | Nano Banana differentiator | Prompt pipeline, variant generation, quality fallbacks |
| Media processing and optimization | Animated logos and asset constraints | GIF pipeline, first-frame optimization, CDN-safe assets |
| Data enrichment integrations | Social Intelligence Engine | LinkedIn/domain/company enrichment merge logic and scoring |
| Analytics engineering and experimentation | Performance visibility and auto-actions | Event taxonomy, storage, aggregates, A/B evaluator |
| Automation and notifications | "Analytics that act" promise | Rule engine, weekly digest, push/email/Slack triggers |
| Organization and RBAC architecture | Business tier command center | Roles, brand enforcement, mass deploy, compliance checks |
| CRM and webhook integration | Push engagement into sales workflows | HubSpot/Salesforce/Pipedrive adapters, webhook pipeline |
| Scheduling and campaign orchestration | Time-based/recurring content activation | Campaign resolver, timezone logic, priority rules |
| Security and privacy engineering | Protect user/org data and credentials | RLS, credential encryption, hash strategy, audit trail |
| QA, compatibility, and release ops | Prevent regressions in critical flows | Email client matrix tests, E2E tests, CI gates, launch checklist |

---

## 3) Brainstorming Protocol (Use Before Major Builds)

Use this flow before implementing epics, major refactors, or monetization changes.

### Step A: Frame the problem (15-30 min)
- Define target persona and JTBD.
- Define measurable outcome (activation, CTR, install completion, conversion, retention).
- Define constraints (email client rules, latency targets, plan limits, compliance limits).

### Step B: Generate options in 3 lanes (30-45 min)
- Lane 1: UI/UX concepts (interaction model, onboarding friction, visual hierarchy).
- Lane 2: Server/platform concepts (schema, APIs, worker behavior, queues, automation).
- Lane 3: Growth/monetization concepts (paywall trigger, trial timing, upgrade UX).

### Step C: Converge using weighted scoring (15-20 min)
Score each option 1-5 on:
- User impact
- Build complexity
- Time to value
- Operational risk
- Revenue impact

### Step D: Record decisions (10 min)
- Create an ADR-style note:
  - Context
  - Decision
  - Rejected alternatives
  - Risks and mitigations
  - Follow-up experiments

---

## 4) Planning Model and Decomposition Rules

### 4.1 Work item hierarchy
- Vision -> Epic -> Feature -> Story -> Task -> Test.

### 4.2 Parity rule (UI/UX <-> Server)
No feature is "done" unless both tracks are complete in the same iteration:

1. UI/UX completion
   - Final screen states: loading, empty, error, success
   - Interaction + accessibility pass
2. Server completion
   - API/schema/worker behavior implemented
   - Validation, auth, and error contracts finalized
3. Integration completion
   - UI wired to production contracts (not mocks)
   - Analytics events emitted and validated
4. Quality completion
   - Unit/integration tests
   - Cross-client or platform acceptance tests

### 4.3 Story template (required fields)
- User story
- UI/UX deliverables
- Server/platform deliverables
- Event instrumentation
- Acceptance criteria
- Test plan
- Rollback plan

### 4.4 Capacity split guideline
- Target sprint capacity: 50% experience track, 50% platform track.
- If one side slips, scope is reduced to preserve parity. Do not ship UI-only or backend-only versions of major features.

---

## 5) Sequential Build Plan With Parity

The phases below are ordered dependencies and map directly to PRD scope.

| Phase | Objective | UI/UX Track (Parity A) | Server/Platform Track (Parity B) | Exit Criteria |
|---|---|---|---|---|
| 0. Foundation | Project and runtime baseline | App shell, nav skeleton, design tokens, component scaffolds | Supabase project, schema baseline, RLS policies, edge function scaffolds, CI | Authenticated app boots, DB/RLS validated, CI green |
| 1. Signature Core IP | Generate perfect email HTML | Editor preview shell, layout chooser UI | HTML generator, template renderer, tracking link wrapper, pixel append | Golden HTML snapshots pass for Gmail/Outlook/Apple Mail |
| 2. Block System | Modular signature editing | Block toolbar/inspector, drag reorder, style panel | Block config schema, validation, HTML mapping for all core blocks | Add/remove/reorder blocks persists and renders correctly |
| 3. Setup + Enrichment | 60-second signature setup | Enrichment review flow, source toggle controls | Enrichment endpoints (individual/company), merge logic, confidence scoring, cache | New user can auto-populate profile and generate first signature |
| 4. Template + Brand System | Fast style selection and consistency | Template gallery/filtering, premium labels, brand color UI | Template seed data, plan gating, brand extraction endpoint | Template apply/edit/save works with plan restrictions |
| 5. Signature Lifecycle | Save/install/version/rollback | Signature list/detail, install guides, copy/test flow, version UI | Signature CRUD, version table, HTML regeneration, test-email endpoint | User can install, compare versions, and rollback safely |
| 6. Analytics V1 | Trustworthy performance visibility | Analytics summary cards, chart toggles, link/banner tables | Tracking worker (open/click/banner), event queue, aggregation functions/materialized views | Event counts and dashboard totals reconcile within tolerance |
| 7. Nano Banana + Banner Delivery | AI-driven campaign creative | Prompt flow, variant chooser, banner gallery | Banner generation pipeline, CDN publish, A/B splitter, cache purge strategy | Banner swap updates existing signatures without reinstall |
| 8. Campaign Scheduling | Time-aware signature content | Campaign CRUD UI, schedule builder, active/upcoming/completed views | Campaign schema, resolver engine, timezone handling, worker integration | Scheduled campaigns activate/revert automatically |
| 9. Dynamic Blocks | Server-rendered live content | Block setup UX for countdown/testimonial/QR/video/scheduler | Dynamic render worker (Satori), KV/cache strategy, config endpoints | Dynamic images update on TTL without signature reinstall |
| 10. Automation Engine | Analytics that act | Notification center, recommendation prompts, digest settings | Rule evaluation jobs, trigger execution, digest generation, channel dispatch | 7 automation rules run and notify with auditable logs |
| 11. Organization Command Center | Team-wide control and compliance | Org dashboard, brand kit editor, member/dept management, deploy wizard | Org/dept/member RBAC, compliance checker, mass deploy pipelines, audit trail | Admin can deploy updates and monitor compliance status |
| 12. Integrations + Monetization + Launch | Business readiness and scale | Integration setup UX, paywall/pricing screens, onboarding polish | CRM adapters, webhook/Zapier pipeline, RevenueCat enforcement, performance hardening | Paid tiers enforce correctly; launch checklist complete |

---

## 6) Parity Checklists (Gate Before Merge)

### UI/UX Checklist
- [ ] User flow complete with all states
- [ ] Visual consistency with design system
- [ ] Accessibility pass (labels, contrast, touch targets)
- [ ] Client-specific rendering preview where applicable

### Server Checklist
- [ ] Schema/API/worker updates documented
- [ ] RLS and authorization verified
- [ ] Rate limiting and validation in place
- [ ] Observability added (logs/metrics/events)

### Integration Checklist
- [ ] End-to-end contract tests passing
- [ ] Analytics events emitted for key actions
- [ ] Fallback behavior verified for provider/API failures
- [ ] Rollback plan tested

---

## 7) Testing and Quality Strategy

- Unit tests:
  - HTML generation functions, campaign resolver, automation rules, enrichment merge logic.
- Integration tests:
  - Edge function contracts, worker routes, tracking to analytics pipeline, CRM/webhook push.
- Snapshot and compatibility tests:
  - Golden HTML outputs for major templates and blocks.
  - Client matrix for Gmail/Outlook/Apple Mail/Yahoo.
- E2E tests:
  - Onboarding -> create signature -> install -> analytics event appears.
  - Banner generation -> schedule -> auto-swap -> analytics attribution.
  - Org deploy -> member reinstall prompt -> compliance update.

---

## 8) Definition of Done (Global)

A feature is done only when:
- UI/UX and server tasks are both complete in the same milestone.
- Observability and analytics events are validated.
- Tests pass and no critical compatibility regressions are open.
- Documentation and runbooks are updated.
- Security and plan-gating constraints are enforced.

---

## 9) Immediate Execution Order (First 4 Milestones)

1. Phase 0 Foundation
2. Phase 1 Signature Core IP
3. Phase 2 Block System
4. Phase 3 Setup + Enrichment

Rationale: this sequence delivers a working, differentiated signature product quickly while establishing the architecture needed for analytics, banners, and organization features.

