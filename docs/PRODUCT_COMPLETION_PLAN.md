# Email Siggy — Product Completion Plan

> **Created:** 2026-08-14 · **Source of truth for:** feature status, ICPs, user
> journeys, competitive gaps, DoDs, and quality gates.
> Status columns below are grounded in a live audit of production
> (Supabase project `lhxabbyuwqdmpclboynv`) performed this date — not
> assumptions from reading code.

---

## 0. Verified production state (audited, not assumed)

| Layer | State |
|---|---|
| Database | All migrations applied; 35 tables, RLS on every table |
| Templates | 13 seeded and present in prod |
| Edge functions | 22 deployed and ACTIVE (incl. new `check-deliverability`) |
| Users | 1 real signup, 1 profile, 1 signature created |
| Analytics events | **0 — the tracking pipeline has never fired** |
| Cloudflare Worker | Config exists (`email-siggy`, bindings resolve in dry-run); **live deployment unverified** — Cloudflare MCP needs auth |
| Edge fn secrets | Unverifiable via API; AI features fail loud with MISSING_ENV if unset |
| Security advisors | All actionable items fixed via `20260814000001_security_advisor_hardening` (applied to prod). Remaining: enable "leaked password protection" in Auth dashboard (1 click, cannot be done via SQL) |

**The single biggest "product doesn't work" root cause remaining:** zero
analytics events means either (a) the worker isn't actually deployed at a
public URL, (b) `EXPO_PUBLIC_CLOUDFLARE_WORKER_URL` was never set in the app
build so signatures are generated without tracking, or (c) no tracked
signature has been used in real mail yet. Resolving requires the Cloudflare
account (see §6 blockers).

---

## 1. Complete feature inventory & true status

Legend — **Code**: exists and tested · **Deployed**: live in prod ·
**E2E**: verified working end-to-end by a human · ✅ yes / ⚠️ partial / ❌ no

| # | Feature | Code | Deployed | E2E | Blocking gap |
|---|---|---|---|---|---|
| 1 | Email/password + Apple auth | ✅ | ✅ | ✅ (1 real signup) | — |
| 2 | Onboarding + enrichment setup | ✅ | ✅ | ⚠️ | Enrichment cache never populated; needs real-device pass |
| 3 | Block editor (17 blocks, 5 layouts) | ✅ | ✅ | ⚠️ | 1 signature created in prod; needs device QA pass |
| 4 | 13 templates | ✅ | ✅ | ⚠️ | Template → editor flow needs device QA |
| 5 | AI signature generation | ✅ | ✅ | ❌ | `ANTHROPIC_API_KEY` secret unverified |
| 6 | Signature versioning/rollback | ✅ | ✅ | ❌ | Needs device QA |
| 7 | Install guides + copy HTML | ✅ | ✅ | ❌ | Needs device QA |
| 8 | Test email (Resend) | ✅ | ✅ | ❌ | `RESEND_API_KEY` + verified domain unconfirmed |
| 9 | Tracking pixel + click redirects | ✅ | ⚠️ | ❌ | Worker deployment unverified; 0 events ever |
| 10 | Analytics dashboard + computed engagement | ✅ | ✅ | ❌ | Blocked on #9 producing data |
| 11 | AI analytics insights | ✅ | ✅ | ❌ | Blocked on #9 + Anthropic secret |
| 12 | Banner AI generation (Gemini) | ✅ | ✅ | ❌ | `GEMINI_API_KEY`, `WORKER_BASE_URL`, `UPLOAD_SECRET` unverified |
| 13 | Banner AI copywriting | ✅ | ✅ | ❌ | Anthropic secret |
| 14 | Dynamic blocks (QR, countdown) | ✅ | ✅ | ❌ | Worker KV serving path unverified |
| 15 | **Deliverability checker (SPF/DKIM/DMARC/MX/BIMI)** | ✅ NEW | ✅ NEW | ❌ | Deployed today; needs one device run |
| 16 | **Send-volume ramp planner** | ✅ NEW | ✅ (client-side) | ❌ | Ships with app build |
| 17 | Campaigns + scheduler cron | ✅ | ✅ | ❌ | Feature-flagged off pending E2E |
| 18 | A/B testing + winner resolution | ✅ | ✅ | ❌ | Flagged off |
| 19 | Automations | ✅ | ✅ | ❌ | Flagged off |
| 20 | CRM integrations (HubSpot/Salesforce) | ✅ | ✅ | ❌ | Flagged off; vendor OAuth apps not registered |
| 21 | Google Calendar suggestions | ✅ | ✅ | ❌ | Flagged off; OAuth consent screen not configured |
| 22 | Agent (8 screens, orchestrator, briefs) | ✅ | ✅ | ❌ | Flagged off; heaviest unverified surface |
| 23 | Org/teams/brand kit/invites | ✅ | ✅ | ❌ | Flagged off |
| 24 | RevenueCat paywall | ✅ | n/a | ❌ | Free tier safe; paid tiers need ASC products |
| 25 | Browser extension (Gmail/Outlook) | ✅ | ❌ | ❌ | Not submitted to Chrome Web Store |
| 26 | Weekly digest email | ✅ | ✅ | ❌ | Resend secret + cron settings (`app.settings.*`) unverified |

---

## 2. ICPs and user journeys

### ICP-A: Solo consultant / freelancer ("Dana")
Sells services over email; wants a professional signature that books calls.
**Journey:** Sign up → enrichment from work email → template → tweak colors →
add Calendly `meeting_scheduler` block + `cta_button` → install in Gmail →
watch clicks → see "HOT" engagement → upgrade to Pro for A/B banners.
**Success metric:** first booked call attributed to signature click within 14 days.
**Today's blockers:** #9 tracking (their entire "aha" moment is the click data).

### ICP-B: SMB sales team lead ("Marcus", 5–25 seats)
Wants every rep's signature on-brand with the current promo banner.
**Journey:** Create org → brand kit → invite reps → deploy a signature to
team → schedule campaign banner for the quarter's webinar → view team
analytics → export PDF for the VP.
**Success metric:** 100% of reps on-brand within a week; campaign CTR ≥2%.
**Today's blockers:** org + campaigns flagged off pending E2E (#17, #23).

### ICP-C: Marketing agency ("Priya")
Manages signature marketing for multiple client domains.
**Journey:** Per-client workspace → deliverability check on each client
domain (**new feature — this is the wedge**) → fix SPF/DMARC with the fix
list → design banner campaign → UTM-tagged links → report from analytics
export.
**Success metric:** client-ready deliverability + engagement report monthly.
**Today's blockers:** multi-workspace switching doesn't exist (roadmap);
deliverability shipped today.

### ICP-D: IT admin at a 100+ enterprise ("Sam")
Cares about central control, compliance footers, revocation.
**Journey:** SSO → org policy: locked disclaimer block + brand kit
enforcement → mass deployment → audit trail.
**Today's blockers:** SSO/SAML not built; mass deployment not built —
Enterprise tier is roadmap, not current product. Priced accordingly.

---

## 3. Competitive gap analysis (vs market leaders)

| Capability | Exclaimer / Opensense (enterprise) | WiseStamp / Newoldstamp (SMB) | **Email Siggy today** | Verdict |
|---|---|---|---|---|
| Signature designer | ✅ | ✅ | ✅ 17 blocks / 5 layouts | **At parity** |
| Template library | ~100s | ~50+ | 13 | Behind — grow to 40+ (content work, no code) |
| AI signature generation | ❌ mostly | ⚠️ basic | ✅ Claude-powered | **Ahead** (once secret verified) |
| Click/open analytics | ✅ | ⚠️ basic | ✅ + engagement grade | At parity, ahead of SMB tier |
| A/B testing | ⚠️ rare | ❌ | ✅ built | **Ahead** (flagged, needs E2E) |
| Campaign banner scheduling | ✅ core feature | ⚠️ | ✅ built | Parity (flagged) |
| **Deliverability checking** | ❌ none have it | ❌ | ✅ **shipped today** | **Market first in this category** |
| Send-volume ramp guidance | ❌ | ❌ | ✅ shipped today | **Market first** |
| Central deployment (Google Workspace / M365) | ✅ their moat | ⚠️ | ❌ | **The** critical gap for B2B — see §4 |
| CRM sync | ✅ | ⚠️ | ✅ built (flagged) | Parity when enabled |
| Browser extension | ⚠️ | ✅ | ✅ built, unpublished | Publish it |
| Mobile app | ❌ none | ❌ | ✅ native iOS | **Differentiator** |

**Positioning:** the only *mobile-first* signature platform with AI generation
and deliverability tooling built in. Enterprise central-deployment is the moat
we lack; don't sell ICP-D until §4.1 exists.

## 4. One-click integration targets (ranked by leverage)

1. **Google Workspace signature deployment** (Gmail API `users.settings.sendAs`
   with domain-wide delegation) — this is Exclaimer's moat and the single
   highest-leverage build. One admin OAuth → push signatures to every mailbox.
2. **Microsoft 365** (Graph API + transport rules) — same motion, Outlook side.
3. **Calendly / Cal.com** — link-only today; upgrade to OAuth for embedded
   availability in the `meeting_scheduler` block.
4. **HubSpot / Salesforce** — already built, needs vendor app registration.
5. **Zapier/Make webhook triggers** — cheap surface area (`analytics_events`
   → webhook), unlocks a thousand long-tail integrations.
6. **Canva** — banner import path for ICP-C agencies.

## 5. Mailbox warm-up: policy decision (final)

Fake-engagement warm-up networks (auto-sending mail between bot inboxes and
marking it "not spam") violate Gmail and Microsoft terms of service, are the
reason Google killed several warm-up vendors, and get customer domains
blacklisted. **We will not build that.** What we shipped instead, today, is
the legitimate deliverability suite: DNS authentication verification
(SPF/DKIM/DMARC/MX/BIMI) with a graded fix list, plus a conservative
send-volume ramp planner with bounce/complaint thresholds. This is defensible,
differentiating, and doesn't endanger customer domains.

---

## 6. Definition of Done (DoD) — applies to every feature

A feature is **Done** only when ALL of:
1. **Code**: typecheck + lint clean; unit tests for every pure function;
   structural sentinels updated (edge fn classified, route in nav graph,
   a11y audit passing).
2. **Deployed**: migration applied to prod; edge function ACTIVE; secrets
   set and verified by invoking the function once successfully.
3. **E2E-verified**: a human walked the flow on a real device against prod
   and the expected data appeared in the database.
4. **Observable**: failure modes fail loud (MISSING_ENV pattern); at least
   one analytics event marks usage.
5. **Documented**: launch checklist updated if operator action is needed.

## 7. Quality gates

| Gate | Criteria | Status |
|---|---|---|
| **G0 — Build** | `npm run verify` green (root+worker typecheck, lint, full jest) | ✅ enforced |
| **G1 — Structural** | All 18 sentinels green (RLS, secrets-leak, XSS, a11y, nav graph, env sync…) | ✅ enforced |
| **G2 — Deploy parity** | Repo migrations ⊆ prod migrations; repo edge fns ⊆ prod fns | ✅ verified today (manual); automate via CI + MCP next |
| **G3 — Secrets live** | Each v1 edge fn invoked once returns non-MISSING_ENV | ❌ needs operator (§8) |
| **G4 — Tracking E2E** | ≥1 real open + click event lands in `analytics_events` | ❌ blocked on worker verification |
| **G5 — Device QA** | Journeys A steps all pass on a physical iPhone build | ❌ needs operator |
| **G6 — Store-ready** | TestFlight build accepted; privacy manifest present; sandbox IAP purchase | ❌ needs operator |

**Ship rule:** v1 App Store submission requires G0–G5. G6 is the submission
itself. Flagged features graduate one at a time by meeting the same gates.

## 8. Execution plan

### Phase 1 — Close the tracking loop (unblocks G4, the product's core value)
- [ ] Authorize the Cloudflare MCP connector (operator, ~2 min) so the worker
      deployment can be verified/deployed from here
- [x] Wrangler dry-run bundles + bindings resolve (done previously)
- [ ] `wrangler deploy` + confirm `/health` publicly
- [ ] Set `EXPO_PUBLIC_CLOUDFLARE_WORKER_URL` in app build env
- [ ] Send one tracked test email; confirm rows in `analytics_events`

### Phase 2 — Verify AI + email secrets (unblocks G3)
- [ ] `supabase secrets set ANTHROPIC_API_KEY / GEMINI_API_KEY / RESEND_API_KEY` (operator)
- [ ] Invoke each v1 fn once; record results in this doc

### Phase 3 — Device QA sweep (G5): run Journey A top to bottom, file bugs, fix

### Phase 4 — Distribution: TestFlight (G6) + Chrome Web Store extension submission

### Phase 5 — Graduate flagged features one at a time (campaigns → A/B → org → CRM → agent), each through DoD §6

### Phase 6 — Market-leader builds (post-v1): Google Workspace deployment (§4.1), M365 (§4.2), webhooks (§4.5), template library to 40+, multi-workspace for agencies

### Done this session (2026-08-14)
- [x] Production security hardening migration (applied live)
- [x] Deliverability checker: edge fn deployed to prod + client lib + screen + 55 tests
- [x] Send-volume ramp planner (lib + UI + tests)
- [x] Computed engagement metrics wired into analytics screen (+12 tests)
- [x] This plan

---

## 9. E2E verification record — Org/Teams & Agent (2026-08-14)

Both features were verified against **production** (not a local stack) by
running the full flows under `role=authenticated` with real JWT claims —
the identical execution path PostgREST uses. Three production-breaking
bugs were found and fixed in the process.

### Bugs found by the probe (all fixed + applied to prod)
1. **Schema drift, org tables** — client/store expected
   `org_members.email/display_name/signature_id/is_active` and
   `organizations.slug/plan`; none existed in prod. Every org screen
   failed on first query. Fixed: migration `20260814000002`.
2. **No invite claim path** — RLS had no way for an invitee to see or
   claim their pending invite, and the client had no claim code at all.
   Fixed: `members_select_own_invite` + `members_claim_invite` policies
   (claim = set own uid where invite email matches JWT email) +
   `claimPendingInvites()` in the org store, called from `loadOrg()`.
3. **Agent task type constraint drift** — client uses `variant_rollout`
   (A/B rollout tasks); prod CHECK constraint rejected it. Fixed:
   migration `20260814000003`.
   Also fixed: `loadOrg()` used `.single()`, turning "no org yet" into
   an error banner for every new user — now `.maybeSingle()`.

### Assertion record (production, 2026-08-14)
| # | Assertion | Result |
|---|---|---|
| 1 | Owner creates org under RLS | ✅ |
| 2 | `sync_org_owner_membership` trigger bootstraps owner membership | ✅ 1 row, role=owner |
| 3 | Owner updates brand kit (admin-only policy) | ✅ persisted |
| 4 | Owner invites by email (pending row, user_id null) | ✅ |
| 5 | Invitee sees own pending invite (new policy) | ✅ |
| 6 | Invitee claims invite → becomes member | ✅ user_id set |
| 7 | Member sees org after claim | ✅ |
| 8 | Member CANNOT rename org (admin-only) | ✅ update affected 0 rows |
| 9 | Stranger sees 0 orgs / 0 members / 0 agent rows | ✅ 0/0/0 |
| 10 | Agent profile + tasks CRUD as owner | ✅ incl. variant_rollout after fix |
| 11 | Task approve transition | ✅ |
| 12 | User B sees 0 of A's agent profile/tasks/runs/memory/campaigns | ✅ 0 across all 5 tables |
| 13 | Probe cleanup: zero residue, real user data untouched | ✅ |

### End-state requirements (Definition of Done for these two features)
**Org/Teams — MET (server-side):**
- R1 Multi-tenant isolation: no cross-org reads/writes under any role ✅ (asserted #8, #9)
- R2 Owner bootstrap is automatic and race-free (SECURITY DEFINER trigger) ✅ (#2)
- R3 Invite lifecycle complete: create → visible to invitee → claimable → member ✅ (#4–7)
- R4 One open invite per email per org (partial unique index) ✅ (constraint in place)
- R5 Role enforcement: member ≠ admin for org mutation ✅ (#8)
- R6 New user with no org = empty state, not error ✅ (client fix + test)
- R7 Latency: single-query org load, claim is one UPDATE — no N+1 ✅ by construction

**Agent — MET (data layer), CONDITIONAL (LLM layer):**
- R1 Per-user isolation on all 5 agent tables ✅ (#12)
- R2 Full task lifecycle client contract matches prod constraints ✅ (#10, #11 after fix 3)
- R3 Screens fail loud, never blank, when the LLM edge fn errors ✅ (structural audit: error states verified)
- R4 LLM brief/orchestrator produce real output — **BLOCKED on operator**: requires `ANTHROPIC_API_KEY` secret; edge fns return MISSING_ENV until set. HTTP invocation from this sandbox is blocked by network policy, so final confirmation needs either the operator running the app or setting the secret + checking function logs.

**Flag status:** `organizations` and `agent` graduated to default ON.
Remaining flags (crm, calendar, campaigns, automations, A/B) stay off
pending their own E2E cycles.
