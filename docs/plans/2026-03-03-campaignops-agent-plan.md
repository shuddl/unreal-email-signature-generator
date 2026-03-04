# CampaignOps Agent — Comprehensive Implementation Plan

> **Date:** 2026-03-03
> **Branch:** `feat/phase2-block-system` (will be implemented on a new `feat/campaignops` branch off this)
> **Goal:** Build an AI-powered marketing operations "employee" inside the Email Siggy iOS app that interprets analytics, generates context-aware email signatures, runs campaigns, and operates on a continuous Observe-Hypothesize-Create-Ship-Measure-Improve loop.

---

## Table of Contents

1. [System Architecture Overview](#1-system-architecture-overview)
2. [Database Schema Additions](#2-database-schema-additions)
3. [New Supabase Edge Functions](#3-new-supabase-edge-functions)
4. [New Cloudflare Worker Routes](#4-new-cloudflare-worker-routes)
5. [New iOS Screens](#5-new-ios-screens)
6. [New Zustand Stores](#6-new-zustand-stores)
7. [Phase-Gated Implementation Tasks](#7-phase-gated-implementation-tasks)

---

## 1. System Architecture Overview

### On-Device (iOS / React Native)

| Component | Responsibility |
|---|---|
| Agent Setup Wizard | One-screen wizard: role template, tone, authority, offer, guardrails |
| Agent Dashboard | Hub linking to inbox, brief, signature lab, campaign console |
| Work Inbox | Approve/reject agent-proposed tasks (signature updates, campaigns, experiments) |
| Daily Brief | 5-bullet summary card rendered from `agent_runs` output |
| Signature Lab | Create/manage signature variants with context-aware CTAs, view click analytics |
| Campaign Console | Create/manage campaigns with variants, audience, goals, schedule |
| Analytics Brain (UI) | Insight cards, anomaly alerts, funnel/cohort views layered on existing analytics |

All screens use React Native Paper components, expo-router navigation, and Zustand stores. No LLM inference runs on-device -- all AI calls route through the `agent-orchestrator` edge function.

### Backend (Supabase)

| Component | Responsibility |
|---|---|
| Postgres tables | Agent profile, tasks, runs, memory, signature variants, clicks, campaign variants, sends, events, aggregations, funnels, cohorts |
| Edge functions | `agent-orchestrator` (main brain), `agent-daily-brief`, `agent-anomaly-check`, `agent-experiment-eval`, `agent-weekly-strategy` |
| Cron triggers | pg_cron schedules edge function invocations (hourly anomaly, daily brief, weekly strategy) |
| Gemini API | Called from `agent-orchestrator` via Supabase secret `GEMINI_API_KEY` for Phases 2+ |

### Edge (Cloudflare Workers)

| Component | Responsibility |
|---|---|
| `/s/:slug` route | Signature variant CTA click tracking + redirect |
| `/v/:variantId` route | Variant-aware banner serving (extends existing `/b/:id`) |
| Enhanced `/c/:code` | Adds `campaign_id` and `variant_id` to click events |
| Enhanced `/o/:sigId` | Adds variant assignment header for A/B bucketing |

### Data Flow

```
[Email Client] --pixel open--> [Worker /o/:sigId] --log--> [analytics_events]
[Email Client] --CTA click--> [Worker /s/:slug]   --log--> [signature_clicks] --redirect--> [destination]
[Email Client] --link click--> [Worker /c/:code]   --log--> [analytics_events] --redirect--> [destination]
                                                                    |
[pg_cron hourly] --> [agent-anomaly-check]  <-- reads -- [analytics_events, events_daily_agg]
[pg_cron daily]  --> [agent-daily-brief]    <-- reads -- [analytics_events, signature_variants, agent_tasks]
[pg_cron weekly] --> [agent-weekly-strategy] <-- reads -- [all tables] --> writes --> [agent_tasks, agent_runs]
                                                                    |
[iOS App] <-- reads -- [agent_tasks, agent_runs, agent_memory] -- user approves/rejects --> [agent_tasks]
```

---

## 2. Database Schema Additions

### Migration 1: Agent Core (`20260303100001_agent_core.sql`)

```sql
-- ============================================================
-- AGENT PROFILE — One per user, stores the "DNA" of the agent
-- ============================================================

CREATE TABLE agent_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  role_title TEXT NOT NULL DEFAULT 'Growth Marketer',
  role_template TEXT NOT NULL DEFAULT 'founder'
    CHECK (role_template IN ('founder', 'coach', 'agency', 'recruiter', 'custom')),
  tone TEXT NOT NULL DEFAULT 'direct'
    CHECK (tone IN ('direct', 'warm', 'minimal', 'playful', 'premium')),
  authority_level TEXT NOT NULL DEFAULT 'suggest'
    CHECK (authority_level IN ('suggest', 'semi-auto', 'auto')),
  work_hours JSONB NOT NULL DEFAULT '{"frequency":"daily","timezone":"UTC","active_hours":[9,17]}',
  brand_voice TEXT,
  banned_phrases TEXT[] DEFAULT '{}',
  icp_definitions JSONB DEFAULT '[]',
  primary_offer TEXT,
  guardrails JSONB NOT NULL DEFAULT '{
    "max_sends_per_day": 50,
    "require_approval_for_signature": true,
    "require_approval_for_campaign": true,
    "max_variants_per_signature": 5,
    "max_daily_llm_calls": 20,
    "blocked_domains": []
  }',
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TRIGGER agent_profiles_updated_at
  BEFORE UPDATE ON agent_profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- AGENT TASKS — The work inbox: proposals the agent creates
-- ============================================================

CREATE TABLE agent_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN (
    'signature_update', 'campaign_draft', 'brief', 'experiment',
    'recommendation', 'anomaly_alert', 'variant_rollout', 'content_refresh'
  )),
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'completed', 'in_progress', 'expired')),
  priority INTEGER DEFAULT 5 CHECK (priority BETWEEN 1 AND 10),
  payload JSONB DEFAULT '{}',
  expires_at TIMESTAMPTZ,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_agent_tasks_user_status ON agent_tasks(user_id, status);
CREATE INDEX idx_agent_tasks_type ON agent_tasks(type, created_at);

CREATE TRIGGER agent_tasks_updated_at
  BEFORE UPDATE ON agent_tasks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- AGENT RUNS — Execution log for each agent job
-- ============================================================

CREATE TABLE agent_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  run_type TEXT NOT NULL CHECK (run_type IN (
    'daily_brief', 'anomaly_check', 'experiment_eval',
    'weekly_strategy', 'monthly_recalibration', 'on_demand'
  )),
  started_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  completed_at TIMESTAMPTZ,
  duration_ms INTEGER,
  llm_tokens_used INTEGER DEFAULT 0,
  llm_cost_usd NUMERIC(8, 6) DEFAULT 0,
  output JSONB DEFAULT '{}',
  error TEXT,
  CONSTRAINT valid_duration CHECK (duration_ms IS NULL OR duration_ms >= 0)
);

CREATE INDEX idx_agent_runs_user_type ON agent_runs(user_id, run_type, started_at);

-- ============================================================
-- AGENT MEMORY — Persistent context the agent remembers
-- ============================================================

CREATE TABLE agent_memory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  memory_type TEXT NOT NULL CHECK (memory_type IN (
    'insight', 'preference', 'experiment_result', 'audience_signal',
    'brand_rule', 'performance_baseline', 'seasonal_pattern'
  )),
  key TEXT NOT NULL,
  value JSONB NOT NULL,
  confidence NUMERIC(3, 2) DEFAULT 1.0 CHECK (confidence BETWEEN 0 AND 1),
  source TEXT,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(user_id, memory_type, key)
);

CREATE INDEX idx_agent_memory_user_type ON agent_memory(user_id, memory_type);

CREATE TRIGGER agent_memory_updated_at
  BEFORE UPDATE ON agent_memory
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- RLS POLICIES
-- ============================================================

ALTER TABLE agent_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_memory ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own agent profile"
  ON agent_profiles FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own agent tasks"
  ON agent_tasks FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users view own agent runs"
  ON agent_runs FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users manage own agent memory"
  ON agent_memory FOR ALL USING (auth.uid() = user_id);
```

### Migration 2: Signature Variants (`20260303100002_signature_variants.sql`)

```sql
-- ============================================================
-- SIGNATURE VARIANTS — Context-aware signature variations
-- ============================================================

CREATE TABLE signature_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  signature_id UUID NOT NULL REFERENCES signatures(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  variant_type TEXT NOT NULL DEFAULT 'outbound'
    CHECK (variant_type IN ('outbound', 'support', 'investor', 'recruiting', 'event', 'custom')),
  config JSONB NOT NULL,
  html TEXT NOT NULL,
  cta_type TEXT CHECK (cta_type IN (
    'book_call', 'case_study', 'download', 'waitlist', 'follow', 'custom', 'none'
  )),
  cta_label TEXT,
  cta_destination_url TEXT,
  tracking_slug TEXT UNIQUE,
  is_active BOOLEAN DEFAULT true,
  is_control BOOLEAN DEFAULT false,
  weight INTEGER DEFAULT 50 CHECK (weight BETWEEN 0 AND 100),
  assignment_strategy TEXT DEFAULT 'random'
    CHECK (assignment_strategy IN ('random', 'round_robin', 'user_bucket', 'day_of_week', 'campaign')),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_sig_variants_sig ON signature_variants(signature_id, is_active);
CREATE INDEX idx_sig_variants_slug ON signature_variants(tracking_slug) WHERE tracking_slug IS NOT NULL;

CREATE TRIGGER signature_variants_updated_at
  BEFORE UPDATE ON signature_variants
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- SIGNATURE ASSIGNMENTS — Which variant was served to whom
-- ============================================================

CREATE TABLE signature_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id UUID NOT NULL REFERENCES signature_variants(id) ON DELETE CASCADE,
  signature_id UUID NOT NULL REFERENCES signatures(id) ON DELETE CASCADE,
  recipient_hash TEXT NOT NULL,
  campaign_id UUID REFERENCES campaigns(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE(signature_id, recipient_hash, campaign_id)
);

CREATE INDEX idx_sig_assignments_variant ON signature_assignments(variant_id, assigned_at);

-- ============================================================
-- SIGNATURE CLICKS — Dedicated click tracking for variant CTAs
-- ============================================================

CREATE TABLE signature_clicks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id UUID REFERENCES signature_variants(id) ON DELETE SET NULL,
  tracking_slug TEXT NOT NULL,
  clicked_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  referrer TEXT,
  device_type TEXT,
  ip_hash TEXT,
  user_agent TEXT,
  country TEXT,
  city TEXT,
  utm_source TEXT,
  utm_medium TEXT,
  utm_campaign TEXT,
  campaign_id UUID REFERENCES campaigns(id) ON DELETE SET NULL
);

CREATE INDEX idx_sig_clicks_variant ON signature_clicks(variant_id, clicked_at);
CREATE INDEX idx_sig_clicks_slug ON signature_clicks(tracking_slug, clicked_at);
CREATE INDEX idx_sig_clicks_campaign ON signature_clicks(campaign_id, clicked_at);

-- ============================================================
-- RLS POLICIES
-- ============================================================

ALTER TABLE signature_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE signature_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE signature_clicks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own signature variants"
  ON signature_variants FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users view own signature assignments"
  ON signature_assignments FOR SELECT USING (
    variant_id IN (SELECT id FROM signature_variants WHERE user_id = auth.uid())
  );

CREATE POLICY "Users view own signature clicks"
  ON signature_clicks FOR SELECT USING (
    variant_id IN (SELECT id FROM signature_variants WHERE user_id = auth.uid())
  );
-- Inserts to signature_clicks are done by Cloudflare Worker via service role
```

### Migration 3: Campaign Variants & Sends (`20260303100003_campaign_variants.sql`)

```sql
-- ============================================================
-- CAMPAIGN VARIANTS — A/B test variants within a campaign
-- ============================================================

CREATE TABLE campaign_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT 'Control',
  variant_label TEXT NOT NULL DEFAULT 'A',
  content_config JSONB NOT NULL,
  weight INTEGER DEFAULT 50 CHECK (weight BETWEEN 0 AND 100),
  is_control BOOLEAN DEFAULT false,
  is_winner BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_campaign_variants_campaign ON campaign_variants(campaign_id);

-- ============================================================
-- CAMPAIGN SENDS — Individual send records for campaign exec
-- ============================================================

CREATE TABLE campaign_sends (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES campaign_variants(id) ON DELETE SET NULL,
  recipient_email TEXT NOT NULL,
  recipient_hash TEXT NOT NULL,
  sent_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent'
    CHECK (status IN ('pending', 'sent', 'delivered', 'bounced', 'failed')),
  metadata JSONB DEFAULT '{}'
);

CREATE INDEX idx_campaign_sends_campaign ON campaign_sends(campaign_id, sent_at);
CREATE INDEX idx_campaign_sends_variant ON campaign_sends(variant_id, status);

-- ============================================================
-- CAMPAIGN EVENTS — Open/click/conversion events for campaigns
-- ============================================================

CREATE TABLE campaign_events (
  id BIGSERIAL PRIMARY KEY,
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES campaign_variants(id) ON DELETE SET NULL,
  send_id UUID REFERENCES campaign_sends(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL CHECK (event_type IN (
    'open', 'click', 'conversion', 'unsubscribe', 'bounce'
  )),
  recipient_hash TEXT,
  link_url TEXT,
  user_agent TEXT,
  device_type TEXT,
  country TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_campaign_events_campaign ON campaign_events(campaign_id, event_type, created_at);
CREATE INDEX idx_campaign_events_variant ON campaign_events(variant_id, event_type, created_at);

-- ============================================================
-- RLS POLICIES
-- ============================================================

ALTER TABLE campaign_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaign_sends ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaign_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own campaign variants"
  ON campaign_variants FOR ALL USING (
    campaign_id IN (SELECT id FROM campaigns WHERE user_id = auth.uid())
  );

CREATE POLICY "Users view own campaign sends"
  ON campaign_sends FOR SELECT USING (
    campaign_id IN (SELECT id FROM campaigns WHERE user_id = auth.uid())
  );

CREATE POLICY "Users view own campaign events"
  ON campaign_events FOR SELECT USING (
    campaign_id IN (SELECT id FROM campaigns WHERE user_id = auth.uid())
  );
```

### Migration 4: Analytics Aggregations, Funnels, Cohorts (`20260303100004_analytics_extensions.sql`)

```sql
-- ============================================================
-- EVENTS DAILY AGG — Pre-computed daily rollups (replaces mat view for writes)
-- ============================================================

CREATE TABLE events_daily_agg (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  day DATE NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  signature_id UUID REFERENCES signatures(id) ON DELETE CASCADE,
  campaign_id UUID REFERENCES campaigns(id) ON DELETE SET NULL,
  variant_id UUID,
  event_type TEXT NOT NULL,
  total_count INTEGER NOT NULL DEFAULT 0,
  unique_count INTEGER NOT NULL DEFAULT 0,
  device_mobile INTEGER DEFAULT 0,
  device_desktop INTEGER DEFAULT 0,
  top_country TEXT,
  UNIQUE(day, user_id, signature_id, campaign_id, variant_id, event_type)
);

CREATE INDEX idx_daily_agg_user_day ON events_daily_agg(user_id, day);
CREATE INDEX idx_daily_agg_sig_day ON events_daily_agg(signature_id, day);

ALTER TABLE events_daily_agg ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own daily aggs"
  ON events_daily_agg FOR SELECT USING (auth.uid() = user_id);

-- ============================================================
-- FUNNELS — Funnel definitions the agent discovers or user creates
-- ============================================================

CREATE TABLE funnels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  steps JSONB NOT NULL,
  -- steps: [{"event_type":"open","label":"Email Opened"},{"event_type":"click","label":"CTA Clicked"}]
  conversion_window_hours INTEGER DEFAULT 72,
  is_active BOOLEAN DEFAULT true,
  last_computed_at TIMESTAMPTZ,
  results JSONB DEFAULT '{}',
  -- results: {"step_counts":[1000,350,120],"conversion_rates":[0.35,0.34],"computed_at":"..."}
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TRIGGER funnels_updated_at
  BEFORE UPDATE ON funnels
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

ALTER TABLE funnels ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own funnels"
  ON funnels FOR ALL USING (auth.uid() = user_id);

-- ============================================================
-- COHORTS — Behavioral user segments for targeting
-- ============================================================

CREATE TABLE cohorts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  criteria JSONB NOT NULL,
  -- criteria: {"event_type":"click","min_count":3,"time_window_days":30,"country":"US"}
  member_count INTEGER DEFAULT 0,
  member_hashes TEXT[] DEFAULT '{}',
  is_dynamic BOOLEAN DEFAULT true,
  last_computed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TRIGGER cohorts_updated_at
  BEFORE UPDATE ON cohorts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

ALTER TABLE cohorts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage own cohorts"
  ON cohorts FOR ALL USING (auth.uid() = user_id);

-- ============================================================
-- HELPER: Daily aggregation function (called by cron)
-- ============================================================

CREATE OR REPLACE FUNCTION compute_daily_aggregates(target_date DATE DEFAULT CURRENT_DATE - 1)
RETURNS INTEGER AS $$
DECLARE
  rows_inserted INTEGER;
BEGIN
  INSERT INTO events_daily_agg (day, user_id, signature_id, campaign_id, variant_id, event_type, total_count, unique_count)
  SELECT
    target_date,
    ae.user_id,
    ae.signature_id,
    ae.campaign_id,
    ae.ab_variant,
    ae.event_type,
    COUNT(*)::INTEGER,
    COUNT(DISTINCT ae.recipient_hash)::INTEGER
  FROM analytics_events ae
  WHERE ae.created_at >= target_date
    AND ae.created_at < target_date + INTERVAL '1 day'
    AND ae.user_id IS NOT NULL
  GROUP BY ae.user_id, ae.signature_id, ae.campaign_id, ae.ab_variant, ae.event_type
  ON CONFLICT (day, user_id, signature_id, campaign_id, variant_id, event_type)
  DO UPDATE SET
    total_count = EXCLUDED.total_count,
    unique_count = EXCLUDED.unique_count;

  GET DIAGNOSTICS rows_inserted = ROW_COUNT;
  RETURN rows_inserted;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

### Migration 5: Plan Tier Extension (`20260303100005_plan_agent_tier.sql`)

```sql
-- Add campaignops feature flag to plan system
-- Agent features: free tier gets read-only brief, pro+ gets full agent

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS agent_enabled BOOLEAN DEFAULT false;

-- Existing plan CHECK stays; agent access is controlled per-tier in app logic
-- free: read-only brief (3 bullets), no variants, no campaigns
-- pro: full agent, 3 variants, 5 campaigns/month
-- business: full agent, unlimited variants, unlimited campaigns
-- enterprise: full agent + custom model + priority cron
```

---

## 3. New Supabase Edge Functions

### 3.1 `agent-orchestrator` (Phase 2 -- LLM-enabled)

**Purpose:** Central brain. Receives a `run_type` + context, calls Gemini with a prompt template and tool definitions, returns structured output.

**Location:** `supabase/functions/agent-orchestrator/index.ts`

**Invocation:** Called by other edge functions or directly from iOS app.

**Key responsibilities:**
- Prompt template selection based on `run_type`
- Tool calling interface (read analytics, read signatures, create task, update memory)
- Cost tracking (tokens used, USD cost per call)
- Guardrail enforcement (check `agent_profiles.guardrails` before executing)

**Endpoint contract:**
```typescript
// POST body
{
  runType: 'daily_brief' | 'anomaly_check' | 'experiment_eval' | 'weekly_strategy' | 'on_demand',
  context?: Record<string, unknown>, // additional context for the prompt
}

// Response
{
  runId: string,
  output: Record<string, unknown>, // structured output from LLM
  tokensUsed: number,
  costUsd: number,
}
```

### 3.2 `agent-daily-brief` (Phase 1 -- deterministic, Phase 2 -- LLM-enhanced)

**Purpose:** Generate 5-bullet daily brief from analytics data.

**Location:** `supabase/functions/agent-daily-brief/index.ts`

**Phase 1 behavior:** Pure heuristics -- compares last 24h vs prior 24h for opens, clicks, CTR. Identifies top variant, stale items, pending tasks.

**Phase 2 behavior:** Calls `agent-orchestrator` with analytics context to generate natural-language bullets.

**Cron:** Daily at user's configured `work_hours.active_hours[0]` (default 9 AM in their timezone).

### 3.3 `agent-anomaly-check` (Phase 1 -- deterministic)

**Purpose:** Hourly metrics monitoring. Detects sudden drops/spikes in opens, clicks, CTR.

**Location:** `supabase/functions/agent-anomaly-check/index.ts`

**Logic:**
- Compare last 1h to same hour previous 7 days (rolling average)
- If deviation > 2 standard deviations, create `anomaly_alert` task
- Rate-limit: max 1 anomaly alert per metric per 6 hours

### 3.4 `agent-experiment-eval` (Phase 3)

**Purpose:** Evaluate running A/B experiments for statistical significance.

**Location:** `supabase/functions/agent-experiment-eval/index.ts`

**Logic:**
- For each active experiment (signature variants or campaign variants with `is_control=true`)
- Compute z-score between control and treatment
- If significant (p < 0.05) and min sample met, create `variant_rollout` task
- If not significant after 14 days, create `recommendation` task to extend or stop

### 3.5 `agent-weekly-strategy` (Phase 2)

**Purpose:** Weekly campaign planning. Runs every Monday.

**Location:** `supabase/functions/agent-weekly-strategy/index.ts`

**Logic:**
- Aggregate past week's performance
- Identify winning/losing variants and campaigns
- Call `agent-orchestrator` with context to generate 3-5 campaign proposals
- Store as `campaign_draft` tasks in work inbox

### 3.6 `compute-daily-agg` (Phase 1)

**Purpose:** Nightly aggregation of analytics_events into events_daily_agg.

**Location:** `supabase/functions/compute-daily-agg/index.ts`

**Logic:** Calls `compute_daily_aggregates()` SQL function for yesterday's date.

**Cron:** Daily at 01:00 UTC.

---

## 4. New Cloudflare Worker Routes

### 4.1 `GET /s/:slug` -- Signature Variant Click Tracking

**File:** `workers/src/routes/signature-click.ts`

**Behavior:**
1. Look up `signature_variants` by `tracking_slug = :slug`
2. If not found, 302 redirect to `https://emailsiggy.com`
3. Insert row into `signature_clicks` with device_type, ip_hash, referrer, UTMs, country, city
4. 302 redirect to `cta_destination_url`

**Integration with existing infrastructure:**
- Reuses `parseUserAgent`, `extractGeo` from existing worker utils
- Uses same Supabase REST API pattern as `handleClick`

### 4.2 Enhanced `GET /c/:code` -- Campaign-Aware Click Tracking

**File:** Modify `workers/src/routes/click.ts`

**Changes:**
- After looking up `tracked_links`, check if the link has a `campaign_id` column
- If so, include `campaign_id` in the `logEvent` call
- Also check for `variant_id` query param in the redirect URL (set by signature variant system)

### 4.3 Enhanced `GET /b/:id` -- Variant-Aware Banner Serving

**File:** Modify `workers/src/routes/banner.ts`

**Changes:**
- After A/B variant resolution, check if the banner is part of a campaign with `campaign_variants`
- Log `campaign_id` and `variant_id` in the banner impression event

### 4.4 `GET /v/:variantId` -- Signature Variant Assignment Endpoint

**File:** `workers/src/routes/variant-assign.ts`

**Behavior:**
1. Look up `signature_variants` by ID, fetch all active variants for the same `signature_id`
2. Apply assignment strategy: `random` (weighted), `round_robin`, `user_bucket` (hash recipient), `day_of_week`, or `campaign`
3. Record assignment in `signature_assignments`
4. Return variant HTML as response body (for iframe/embed) or 302 redirect to variant-specific pixel

**Note:** This endpoint is primarily used by the enhanced HTML generator, not called directly from email clients.

---

## 5. New iOS Screens

### 5.1 Agent Setup Wizard (`app/agent/index.tsx`)

**Description:** 4-step wizard that "hires" the agent.

**Steps:**
1. **Role Template Picker** -- Cards for founder, coach, agency, recruiter with descriptions
2. **Tone & Brand Voice** -- SegmentedButtons for tone, TextInput for brand voice notes
3. **Primary Offer** -- What CTA should the agent optimize for
4. **Authority Level** -- suggest / semi-auto / auto, with guardrail toggles

**Components:** Card, Chip, SegmentedButtons, TextInput, Button, Stepper dots
**Navigation:** On completion, `router.replace('/agent/dashboard')`
**Store:** `useAgentProfileStore.createDefaultProfile()` then `saveProfile()`

### 5.2 Agent Dashboard (`app/agent/dashboard.tsx`)

**Description:** Central hub showing agent status and quick links.

**Sections:**
- **Agent Card** -- Avatar, role title, status indicator (working / idle / sleeping)
- **Today's Brief** -- Summary card with 3 headline metrics and "View Full Brief" link
- **Pending Tasks** -- Badge count + link to inbox
- **Quick Actions** -- Buttons: "New Variant", "New Campaign", "View Analytics"

**Layout:** ScrollView with Card components, bottom navigation to sub-screens
**Navigation:** Links to `/agent/inbox`, `/agent/brief`, `/agent/signature-lab`, `/agent/campaigns`

### 5.3 Work Inbox (`app/agent/inbox.tsx`)

**Description:** List of agent-proposed tasks with approve/reject/view actions.

**Features:**
- FlatList with task cards, each showing: type icon, title, description preview, priority chip
- Swipe right to approve, swipe left to reject
- Tap to expand and see full payload (signature preview, campaign draft, etc.)
- Filter tabs: All | Pending | Completed | Rejected

**Store:** `useAgentTasksStore` -- `loadTasks()`, `approveTask(id)`, `rejectTask(id)`

### 5.4 Daily Brief (`app/agent/brief.tsx`)

**Description:** 5-bullet summary card with metrics deltas.

**Features:**
- Pull-to-refresh to regenerate
- Each bullet has: type icon (win/loss/change/action/experiment), text, optional metric badge
- Bottom: "Top Variant" highlight card, "Recommended Action" button

**Data:** Calls `supabase.functions.invoke('agent-daily-brief')` or reads latest `agent_runs` where `run_type='daily_brief'`

### 5.5 Campaign Console (`app/agent/campaigns.tsx`)

**Description:** Enhanced campaign management with variants, audience, goals.

**Features:**
- Campaign list with status badges (draft, active, completed, paused)
- Create flow: name -> content type -> variants (A/B) -> audience -> schedule -> goals
- Campaign detail: variant performance comparison chart, send history, conversion funnel
- Integrates with existing `useCampaignStore` and new `useCampaignVariantStore`

### 5.6 Signature Lab (`app/agent/signature-lab.tsx`)

**Description:** Create and manage context-aware signature variants.

**Features:**
- List variants grouped by parent signature
- Create variant: pick type (outbound/support/investor/recruiting), configure CTA, set weight
- Variant preview: live HTML render in WebView
- Click analytics: bar chart showing clicks per variant over time
- Quick actions: duplicate, toggle active, set as control

### 5.7 Setup Wizard for Existing Users (`app/agent/setup.tsx`)

**Description:** Onboarding modal for existing users who upgrade to a plan with agent access.

**Flow:** Same 4 steps as index.tsx but presented as a bottom sheet / modal.

### 5.8 Tab Bar Addition

**File:** Modify `app/(tabs)/_layout.tsx`

Add a new tab (or replace one of the existing 6):

```typescript
<Tabs.Screen
  name="agent/index"
  options={{
    title: 'Agent',
    tabBarIcon: ({ color, size }) => (
      <MaterialCommunityIcons name="robot-outline" size={size} color={color} />
    ),
  }}
/>
```

Alternatively, add agent entry point to the Settings screen as a prominent card if tab bar space is limited.

---

## 6. New Zustand Stores

### 6.1 `useAgentProfileStore` (`lib/stores/agent-profile.ts`)

```typescript
interface AgentProfileStore {
  profile: AgentProfile | null;
  isLoading: boolean;
  error: string | null;
  hasAgent: boolean; // derived: profile !== null

  loadProfile: () => Promise<void>;
  saveProfile: (updates: Partial<AgentProfile>) => Promise<void>;
  createDefaultProfile: (roleTemplate: RoleTemplate) => Promise<void>;
  deleteProfile: () => Promise<void>;
}
```

### 6.2 `useAgentTasksStore` (`lib/stores/agent-tasks.ts`)

```typescript
interface AgentTasksStore {
  tasks: AgentTask[];
  pendingCount: number; // derived
  isLoading: boolean;
  error: string | null;

  loadTasks: (filter?: { status?: string; type?: string }) => Promise<void>;
  approveTask: (id: string) => Promise<void>;
  rejectTask: (id: string, reason?: string) => Promise<void>;
  completeTask: (id: string) => Promise<void>;
  createTask: (input: CreateAgentTaskInput) => Promise<string>;
}
```

### 6.3 `useAgentRunsStore` (`lib/stores/agent-runs.ts`)

```typescript
interface AgentRunsStore {
  runs: AgentRun[];
  latestBrief: AgentRun | null; // latest where run_type='daily_brief'
  isLoading: boolean;
  error: string | null;

  loadRuns: (runType?: string, limit?: number) => Promise<void>;
  triggerRun: (runType: string) => Promise<string>;
}
```

### 6.4 `useSignatureVariantsStore` (`lib/stores/signature-variants.ts`)

```typescript
interface SignatureVariantsStore {
  variants: SignatureVariant[];
  isLoading: boolean;
  error: string | null;

  loadVariants: (signatureId?: string) => Promise<void>;
  createVariant: (input: CreateSignatureVariantInput) => Promise<string>;
  updateVariant: (id: string, updates: Partial<SignatureVariant>) => Promise<void>;
  toggleActive: (id: string, isActive: boolean) => Promise<void>;
  deleteVariant: (id: string) => Promise<void>;
  setAsControl: (id: string) => Promise<void>;
}
```

### 6.5 `useSignatureClicksStore` (`lib/stores/signature-clicks.ts`)

```typescript
interface SignatureClicksStore {
  clicks: SignatureClickAggregate[];
  totalClicks: number;
  isLoading: boolean;
  error: string | null;

  loadClicks: (variantId: string, days?: number) => Promise<void>;
  loadClicksBySlug: (slug: string, days?: number) => Promise<void>;
  loadAllVariantClicks: (signatureId: string, days?: number) => Promise<void>;
}
```

### 6.6 `useCampaignVariantsStore` (`lib/stores/campaign-variants.ts`)

```typescript
interface CampaignVariantsStore {
  variants: CampaignVariant[];
  isLoading: boolean;
  error: string | null;

  loadVariants: (campaignId: string) => Promise<void>;
  createVariant: (input: CreateCampaignVariantInput) => Promise<string>;
  updateVariant: (id: string, updates: Partial<CampaignVariant>) => Promise<void>;
  deleteVariant: (id: string) => Promise<void>;
  declareWinner: (id: string) => Promise<void>;
}
```

### 6.7 `useAgentMemoryStore` (`lib/stores/agent-memory.ts`)

```typescript
interface AgentMemoryStore {
  memories: AgentMemory[];
  isLoading: boolean;
  error: string | null;

  loadMemories: (type?: string) => Promise<void>;
  getMemory: (type: string, key: string) => AgentMemory | null;
  setMemory: (type: string, key: string, value: unknown, confidence?: number) => Promise<void>;
  deleteMemory: (id: string) => Promise<void>;
  clearExpired: () => Promise<void>;
}
```

---

## 7. Phase-Gated Implementation Tasks

---

### PHASE 1: Agent MVP (No LLM Required)

**Exit Criteria:** User can create agent profile, generate 3 signature variants with tracked CTAs, see click analytics per variant, and receive a deterministic daily brief from real data.

---

#### Task 1.1: Database Migrations (Agent Core)

**Files to create:**
- `supabase/migrations/20260303100001_agent_core.sql`
- `supabase/migrations/20260303100002_signature_variants.sql`
- `supabase/migrations/20260303100003_campaign_variants.sql`
- `supabase/migrations/20260303100004_analytics_extensions.sql`
- `supabase/migrations/20260303100005_plan_agent_tier.sql`

**Steps:**
1. Create migration files with SQL from Section 2 above
2. Run `npx supabase db push` to apply
3. Verify tables exist: `npx supabase db dump --schema public | grep "CREATE TABLE"`
4. Verify RLS policies: spot-check with `SELECT * FROM pg_policies WHERE tablename LIKE 'agent%'`

**Exit criteria:** All 13 new tables created, all RLS policies active, `compute_daily_aggregates` function works.

**Commit:** `feat(agent): add Phase 1 database migrations for CampaignOps`

---

#### Task 1.2: TypeScript Types for Agent

**Files to create:**
- `lib/types/agent.ts`

**Step 1:** Define all agent-related types:

```typescript
// lib/types/agent.ts

export type RoleTemplate = 'founder' | 'coach' | 'agency' | 'recruiter' | 'custom';
export type AgentTone = 'direct' | 'warm' | 'minimal' | 'playful' | 'premium';
export type AuthorityLevel = 'suggest' | 'semi-auto' | 'auto';

export type AgentTaskType =
  | 'signature_update'
  | 'campaign_draft'
  | 'brief'
  | 'experiment'
  | 'recommendation'
  | 'anomaly_alert'
  | 'variant_rollout'
  | 'content_refresh';

export type AgentTaskStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'completed'
  | 'in_progress'
  | 'expired';

export type AgentRunType =
  | 'daily_brief'
  | 'anomaly_check'
  | 'experiment_eval'
  | 'weekly_strategy'
  | 'monthly_recalibration'
  | 'on_demand';

export type MemoryType =
  | 'insight'
  | 'preference'
  | 'experiment_result'
  | 'audience_signal'
  | 'brand_rule'
  | 'performance_baseline'
  | 'seasonal_pattern';

export type VariantType = 'outbound' | 'support' | 'investor' | 'recruiting' | 'event' | 'custom';
export type CtaType = 'book_call' | 'case_study' | 'download' | 'waitlist' | 'follow' | 'custom' | 'none';
export type AssignmentStrategy = 'random' | 'round_robin' | 'user_bucket' | 'day_of_week' | 'campaign';

export interface AgentGuardrails {
  maxSendsPerDay: number;
  requireApprovalForSignature: boolean;
  requireApprovalForCampaign: boolean;
  maxVariantsPerSignature: number;
  maxDailyLlmCalls: number;
  blockedDomains: string[];
}

export interface AgentWorkHours {
  frequency: 'hourly' | 'daily' | 'weekly';
  timezone: string;
  activeHours: [number, number]; // [start, end] in 24h
}

export interface AgentProfile {
  id: string;
  userId: string;
  roleTitle: string;
  roleTemplate: RoleTemplate;
  tone: AgentTone;
  authorityLevel: AuthorityLevel;
  workHours: AgentWorkHours;
  brandVoice: string | null;
  bannedPhrases: string[];
  icpDefinitions: Array<{ name: string; description: string }>;
  primaryOffer: string | null;
  guardrails: AgentGuardrails;
  createdAt: string;
  updatedAt: string;
}

export interface AgentTask {
  id: string;
  userId: string;
  type: AgentTaskType;
  title: string;
  description: string | null;
  status: AgentTaskStatus;
  priority: number;
  payload: Record<string, unknown>;
  expiresAt: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AgentRun {
  id: string;
  userId: string;
  runType: AgentRunType;
  startedAt: string;
  completedAt: string | null;
  durationMs: number | null;
  llmTokensUsed: number;
  llmCostUsd: number;
  output: Record<string, unknown>;
  error: string | null;
}

export interface AgentMemory {
  id: string;
  userId: string;
  memoryType: MemoryType;
  key: string;
  value: unknown;
  confidence: number;
  source: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SignatureVariant {
  id: string;
  userId: string;
  signatureId: string;
  name: string;
  variantType: VariantType;
  config: Record<string, unknown>;
  html: string;
  ctaType: CtaType | null;
  ctaLabel: string | null;
  ctaDestinationUrl: string | null;
  trackingSlug: string | null;
  isActive: boolean;
  isControl: boolean;
  weight: number;
  assignmentStrategy: AssignmentStrategy;
  createdAt: string;
  updatedAt: string;
}

export interface SignatureClickAggregate {
  variantId: string;
  variantName: string;
  totalClicks: number;
  uniqueClicks: number;
  clicksByDay: Array<{ day: string; clicks: number }>;
  topCountries: Array<{ country: string; count: number }>;
  deviceSplit: { mobile: number; desktop: number };
}

export interface CampaignVariant {
  id: string;
  campaignId: string;
  name: string;
  variantLabel: string;
  contentConfig: Record<string, unknown>;
  weight: number;
  isControl: boolean;
  isWinner: boolean;
  createdAt: string;
}

export interface CreateAgentTaskInput {
  type: AgentTaskType;
  title: string;
  description?: string;
  priority?: number;
  payload?: Record<string, unknown>;
  expiresAt?: string;
}

export interface CreateSignatureVariantInput {
  signatureId: string;
  name: string;
  variantType: VariantType;
  ctaType?: CtaType;
  ctaLabel?: string;
  ctaDestinationUrl?: string;
  weight?: number;
  assignmentStrategy?: AssignmentStrategy;
}

export interface CreateCampaignVariantInput {
  campaignId: string;
  name: string;
  variantLabel: string;
  contentConfig: Record<string, unknown>;
  weight?: number;
  isControl?: boolean;
}

export interface BriefBullet {
  type: 'win' | 'loss' | 'change' | 'action' | 'experiment';
  text: string;
  metric?: string;
  delta?: number;
}

export interface DailyBrief {
  generatedAt: string;
  bullets: BriefBullet[];
  topSignatureVariant: string | null;
  recommendedAction: string | null;
  keyMetrics: {
    opens24h: number;
    opensDelta: number;
    clicks24h: number;
    clicksDelta: number;
    ctr24h: number;
    ctrDelta: number;
  };
}

// ─── Constants ───────────────────────────────────────────────────────────────

export const ROLE_TEMPLATES: {
  value: RoleTemplate;
  label: string;
  description: string;
  defaultTone: AgentTone;
}[] = [
  { value: 'founder', label: 'Founder', description: 'GTM + growth ops for early-stage', defaultTone: 'direct' },
  { value: 'coach', label: 'Coach', description: 'Warm, relationship-driven outreach', defaultTone: 'warm' },
  { value: 'agency', label: 'Agency', description: 'SDR + outbound ops at scale', defaultTone: 'premium' },
  { value: 'recruiter', label: 'Recruiter', description: 'Talent acquisition campaigns', defaultTone: 'minimal' },
  { value: 'custom', label: 'Custom', description: 'Configure everything yourself', defaultTone: 'direct' },
];

export const CTA_TYPES: { value: CtaType; label: string }[] = [
  { value: 'book_call', label: 'Book a Call' },
  { value: 'case_study', label: 'Read Case Study' },
  { value: 'download', label: 'Download Resource' },
  { value: 'waitlist', label: 'Join Waitlist' },
  { value: 'follow', label: 'Follow / Connect' },
  { value: 'custom', label: 'Custom CTA' },
  { value: 'none', label: 'No CTA' },
];

export const VARIANT_TYPES: { value: VariantType; label: string; description: string }[] = [
  { value: 'outbound', label: 'Outbound', description: 'Cold outreach and sales' },
  { value: 'support', label: 'Support', description: 'Customer support replies' },
  { value: 'investor', label: 'Investor', description: 'Investor and fundraising' },
  { value: 'recruiting', label: 'Recruiting', description: 'Talent and hiring' },
  { value: 'event', label: 'Event', description: 'Conference and event follow-up' },
  { value: 'custom', label: 'Custom', description: 'Your own context' },
];
```

**Step 2:** Add export to `lib/types/index.ts`:

```typescript
export type { Database, Json } from './database';
export type * from './agent';
```

**Exit criteria:** Types compile with `npx tsc --noEmit` (ignoring existing worker errors).

**Commit:** `feat(agent): add TypeScript types for CampaignOps agent system`

---

#### Task 1.3: Zustand Stores (Agent Core)

**Files to create:**
- `lib/stores/agent-profile.ts`
- `lib/stores/agent-tasks.ts`
- `lib/stores/agent-runs.ts`
- `lib/stores/signature-variants.ts`
- `lib/stores/signature-clicks.ts`

**Steps:**
1. Create each store following existing patterns (see `lib/stores/campaigns.ts` for reference):
   - Use `(supabase.from as any)('table_name')` for untyped tables
   - `toRecord()` helper function to map snake_case DB rows to camelCase TS types
   - Standard `isLoading`, `error`, async actions pattern
2. Each store should follow the interface definitions from Section 6

**Store details:**

`agent-profile.ts`:
- `loadProfile()` -- `.maybeSingle()` since user may not have an agent yet
- `saveProfile()` -- upsert via `.update()` if exists, `.insert()` if not
- `createDefaultProfile(roleTemplate)` -- applies ROLE_DEFAULTS then saves

`agent-tasks.ts`:
- `loadTasks(filter?)` -- filter by status and/or type
- `approveTask(id)` -- updates status to 'approved', sets `reviewed_at`
- `rejectTask(id, reason?)` -- updates status to 'rejected', stores reason in payload
- Optimistic updates for approve/reject for snappy UX

`agent-runs.ts`:
- `loadRuns(runType?, limit?)` -- filtered query, default limit 20
- `triggerRun(runType)` -- calls edge function, stores run record

`signature-variants.ts`:
- `createVariant(input)` -- generates HTML using existing `generateSignatureHTML`, creates tracking slug
- `setAsControl(id)` -- sets `is_control=true` on target, `is_control=false` on all others for same signature_id

`signature-clicks.ts`:
- `loadAllVariantClicks(signatureId, days)` -- aggregates clicks grouped by variant, pivoted by day

**Exit criteria:** All 5 stores compile, all actions return proper types.

**Commit:** `feat(agent): add Zustand stores for agent profile, tasks, runs, variants, clicks`

---

#### Task 1.4: Daily Brief Generator (Pure Function)

**Files to create:**
- `lib/agent/daily-brief.ts`
- `__tests__/agent/daily-brief.test.ts`

**Step 1:** Write the pure brief generator function:

```typescript
// lib/agent/daily-brief.ts
import type { BriefBullet, DailyBrief } from '../types/agent';

export interface BriefInputData {
  opens24h: number;
  opensPrev24h: number;
  clicks24h: number;
  clicksPrev24h: number;
  ctr24h: number;
  ctrPrev24h: number;
  topVariantName: string | null;
  topVariantClicks: number;
  staleSignatureCount: number;
  pendingTaskCount: number;
  activeExperimentCount: number;
  activeVariantCount: number;
  lowPerformerCount: number;
}

export function generateDailyBrief(data: BriefInputData): DailyBrief {
  const bullets: BriefBullet[] = [];

  // 1. Clicks trend
  const clicksDelta = data.clicks24h - data.clicksPrev24h;
  if (clicksDelta > 0) {
    const pct = data.clicksPrev24h > 0
      ? Math.round((clicksDelta / data.clicksPrev24h) * 100)
      : 100;
    bullets.push({
      type: 'win',
      text: `Signature clicks up ${pct}% vs yesterday (${data.clicks24h} total)`,
      metric: 'clicks',
      delta: clicksDelta,
    });
  } else if (clicksDelta < 0) {
    const pct = data.clicksPrev24h > 0
      ? Math.round((Math.abs(clicksDelta) / data.clicksPrev24h) * 100)
      : 0;
    bullets.push({
      type: 'loss',
      text: `Signature clicks down ${pct}% vs yesterday (${data.clicks24h} total)`,
      metric: 'clicks',
      delta: clicksDelta,
    });
  }

  // 2. Opens trend
  const opensDelta = data.opens24h - data.opensPrev24h;
  if (Math.abs(opensDelta) > 5) {
    bullets.push({
      type: opensDelta > 0 ? 'win' : 'loss',
      text: `Email opens ${opensDelta > 0 ? 'up' : 'down'} to ${data.opens24h} (${opensDelta > 0 ? '+' : ''}${opensDelta})`,
      metric: 'opens',
      delta: opensDelta,
    });
  }

  // 3. Top variant
  if (data.topVariantName && data.topVariantClicks > 0) {
    bullets.push({
      type: 'change',
      text: `Top variant: "${data.topVariantName}" with ${data.topVariantClicks} clicks`,
    });
  }

  // 4. Low performers
  if (data.lowPerformerCount > 0) {
    bullets.push({
      type: 'loss',
      text: `${data.lowPerformerCount} banner${data.lowPerformerCount > 1 ? 's' : ''} underperforming — consider refreshing`,
    });
  }

  // 5. Pending tasks
  if (data.pendingTaskCount > 0) {
    bullets.push({
      type: 'action',
      text: `${data.pendingTaskCount} task${data.pendingTaskCount > 1 ? 's' : ''} waiting for your approval`,
    });
  }

  // 6. Active experiments
  if (data.activeExperimentCount > 0) {
    bullets.push({
      type: 'experiment',
      text: `${data.activeExperimentCount} A/B test${data.activeExperimentCount > 1 ? 's' : ''} running`,
    });
  }

  // 7. Stale signatures
  if (data.staleSignatureCount > 0) {
    bullets.push({
      type: 'action',
      text: `${data.staleSignatureCount} signature${data.staleSignatureCount > 1 ? 's' : ''} stale (90+ days old)`,
    });
  }

  // 8. Filler if < 3 bullets
  if (bullets.length < 3 && data.activeVariantCount === 0) {
    bullets.push({
      type: 'action',
      text: 'Create a signature variant with a tracked CTA to start measuring',
    });
  }

  if (bullets.length < 3) {
    bullets.push({
      type: 'action',
      text: 'Schedule a campaign to boost engagement this week',
    });
  }

  const ctrDelta = data.ctr24h - data.ctrPrev24h;

  return {
    generatedAt: new Date().toISOString(),
    bullets: bullets.slice(0, 5),
    topSignatureVariant: data.topVariantName,
    recommendedAction: bullets.find(b => b.type === 'action')?.text ?? null,
    keyMetrics: {
      opens24h: data.opens24h,
      opensDelta,
      clicks24h: data.clicks24h,
      clicksDelta,
      ctr24h: data.ctr24h,
      ctrDelta,
    },
  };
}
```

**Step 2:** Write tests:

```typescript
// __tests__/agent/daily-brief.test.ts
import { generateDailyBrief, BriefInputData } from '../../lib/agent/daily-brief';

const baseData: BriefInputData = {
  opens24h: 100, opensPrev24h: 80,
  clicks24h: 10, clicksPrev24h: 5,
  ctr24h: 10, ctrPrev24h: 6.25,
  topVariantName: 'Outbound v2', topVariantClicks: 8,
  staleSignatureCount: 0, pendingTaskCount: 0,
  activeExperimentCount: 0, activeVariantCount: 2,
  lowPerformerCount: 0,
};

describe('generateDailyBrief', () => {
  test('generates win bullet when clicks up', () => {
    const brief = generateDailyBrief(baseData);
    expect(brief.bullets[0].type).toBe('win');
    expect(brief.bullets[0].delta).toBe(5);
  });

  test('generates loss bullet when clicks down', () => {
    const brief = generateDailyBrief({ ...baseData, clicks24h: 3, clicksPrev24h: 10 });
    expect(brief.bullets[0].type).toBe('loss');
    expect(brief.bullets[0].delta).toBe(-7);
  });

  test('caps at 5 bullets', () => {
    const brief = generateDailyBrief({
      ...baseData,
      staleSignatureCount: 2,
      pendingTaskCount: 3,
      activeExperimentCount: 1,
      lowPerformerCount: 2,
    });
    expect(brief.bullets.length).toBeLessThanOrEqual(5);
  });

  test('includes top variant', () => {
    const brief = generateDailyBrief(baseData);
    expect(brief.topSignatureVariant).toBe('Outbound v2');
  });

  test('fills with action bullets when data sparse', () => {
    const brief = generateDailyBrief({
      ...baseData,
      clicks24h: 5, clicksPrev24h: 5,
      opens24h: 10, opensPrev24h: 10,
      topVariantName: null, topVariantClicks: 0,
      activeVariantCount: 0,
    });
    expect(brief.bullets.length).toBeGreaterThanOrEqual(3);
    expect(brief.bullets.some(b => b.type === 'action')).toBe(true);
  });

  test('keyMetrics has correct deltas', () => {
    const brief = generateDailyBrief(baseData);
    expect(brief.keyMetrics.clicksDelta).toBe(5);
    expect(brief.keyMetrics.opensDelta).toBe(20);
  });
});
```

**Step 3:** Run tests: `npx jest __tests__/agent/daily-brief.test.ts -v`

**Exit criteria:** All tests pass.

**Commit:** `feat(agent): add deterministic daily brief generator with tests`

---

#### Task 1.5: Agent Anomaly Detector (Pure Function)

**Files to create:**
- `lib/agent/anomaly-detector.ts`
- `__tests__/agent/anomaly-detector.test.ts`

**Step 1:** Write detector that compares current hour to rolling 7-day average:

```typescript
// lib/agent/anomaly-detector.ts
export interface HourlyMetric {
  hour: string; // ISO datetime
  opens: number;
  clicks: number;
}

export interface AnomalyResult {
  metric: 'opens' | 'clicks';
  direction: 'spike' | 'drop';
  currentValue: number;
  expectedValue: number;
  deviations: number;
  description: string;
}

export function detectAnomalies(
  currentHour: HourlyMetric,
  historicalHours: HourlyMetric[], // same hour of day, previous 7 days
): AnomalyResult[] {
  const anomalies: AnomalyResult[] = [];

  for (const metric of ['opens', 'clicks'] as const) {
    const values = historicalHours.map(h => h[metric]);
    if (values.length < 3) continue; // need minimum data

    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const stdDev = Math.sqrt(
      values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length
    );

    if (stdDev === 0) continue; // no variance

    const current = currentHour[metric];
    const zScore = (current - mean) / stdDev;

    if (Math.abs(zScore) >= 2) {
      anomalies.push({
        metric,
        direction: zScore > 0 ? 'spike' : 'drop',
        currentValue: current,
        expectedValue: Math.round(mean),
        deviations: Math.round(Math.abs(zScore) * 100) / 100,
        description: `${metric} ${zScore > 0 ? 'spike' : 'drop'}: ${current} vs expected ${Math.round(mean)} (${Math.round(Math.abs(zScore) * 100) / 100} std devs)`,
      });
    }
  }

  return anomalies;
}
```

**Step 2:** Write tests covering: no anomaly, spike, drop, insufficient data, zero variance.

**Exit criteria:** Tests pass.

**Commit:** `feat(agent): add anomaly detection algorithm with tests`

---

#### Task 1.6: Tracking Slug Generator

**Files to create:**
- `lib/agent/tracking-slug.ts`
- `__tests__/agent/tracking-slug.test.ts`

**Step 1:** Generate unique tracking slugs for signature variant CTAs:

```typescript
// lib/agent/tracking-slug.ts

/**
 * Generates a URL-safe tracking slug for a signature variant CTA.
 * Format: {variantType_abbrev}-{short_hash}-{random_suffix}
 * Example: ob-a4f2-x9k
 */
export function generateTrackingSlug(
  variantType: string,
  signatureId: string,
  variantName: string,
): string {
  const typeAbbrevs: Record<string, string> = {
    outbound: 'ob', support: 'sp', investor: 'iv',
    recruiting: 'rc', event: 'ev', custom: 'cu',
  };
  const prefix = typeAbbrevs[variantType] ?? 'cu';

  // Hash from signature + variant for determinism
  let hash = 5381;
  const input = signatureId + '|' + variantName;
  for (let i = 0; i < input.length; i++) {
    hash = ((hash << 5) + hash + input.charCodeAt(i)) >>> 0;
  }
  const hashStr = hash.toString(36).slice(0, 4);

  // Random suffix for uniqueness
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let suffix = '';
  for (let i = 0; i < 3; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }

  return `${prefix}-${hashStr}-${suffix}`;
}
```

**Exit criteria:** Tests pass, slugs are URL-safe and reasonably unique.

**Commit:** `feat(agent): add tracking slug generator for signature variants`

---

#### Task 1.7: Cloudflare Worker -- Signature Click Route

**Files to create:**
- `workers/src/routes/signature-click.ts`

**Files to modify:**
- `workers/src/index.ts` (add route)

**Step 1:** Write the click handler:

```typescript
// workers/src/routes/signature-click.ts
import type { Env } from '../types';
import { parseUserAgent } from '../utils/parse-user-agent';
import { extractGeo } from '../utils/extract-geo';

interface VariantRow {
  id: string;
  cta_destination_url: string;
}

export async function handleSignatureClick(
  request: Request,
  slug: string,
  env: Env,
): Promise<Response> {
  // 1. Look up variant by tracking_slug
  const lookupUrl = `${env.SUPABASE_URL}/rest/v1/signature_variants?tracking_slug=eq.${encodeURIComponent(slug)}&select=id,cta_destination_url&limit=1`;
  const lookupRes = await fetch(lookupUrl, {
    headers: {
      apikey: env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
    },
  });

  if (!lookupRes.ok) {
    return new Response(null, {
      status: 302,
      headers: { Location: 'https://emailsiggy.com' },
    });
  }

  const rows: VariantRow[] = await lookupRes.json();
  if (!rows.length || !rows[0].cta_destination_url) {
    return new Response(null, {
      status: 302,
      headers: { Location: 'https://emailsiggy.com' },
    });
  }

  const variant = rows[0];
  const ua = request.headers.get('User-Agent') ?? '';
  const { deviceType } = parseUserAgent(ua);
  const { country, city } = extractGeo(request.headers);

  // 2. Parse UTM params from query string
  const url = new URL(request.url);
  const utmSource = url.searchParams.get('utm_source');
  const utmMedium = url.searchParams.get('utm_medium');
  const utmCampaign = url.searchParams.get('utm_campaign');

  // 3. Hash IP for privacy-safe uniqueness
  const ip = request.headers.get('CF-Connecting-IP') ?? '';
  const ipHash = ip ? await hashString(ip) : null;

  // 4. Insert click record (fire and forget)
  fetch(`${env.SUPABASE_URL}/rest/v1/signature_clicks`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
      Prefer: 'return=minimal',
    },
    body: JSON.stringify({
      variant_id: variant.id,
      tracking_slug: slug,
      referrer: request.headers.get('Referer'),
      device_type: deviceType,
      ip_hash: ipHash,
      user_agent: ua,
      country,
      city,
      utm_source: utmSource,
      utm_medium: utmMedium,
      utm_campaign: utmCampaign,
    }),
  }).catch(() => {});

  // 5. Validate destination URL
  try {
    const destUrl = new URL(variant.cta_destination_url);
    if (destUrl.protocol !== 'http:' && destUrl.protocol !== 'https:') {
      return new Response(null, {
        status: 302,
        headers: { Location: 'https://emailsiggy.com' },
      });
    }
  } catch {
    return new Response(null, {
      status: 302,
      headers: { Location: 'https://emailsiggy.com' },
    });
  }

  // 6. Redirect
  return new Response(null, {
    status: 302,
    headers: { Location: variant.cta_destination_url },
  });
}

async function hashString(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 16);
}
```

**Step 2:** Add route to `workers/src/index.ts`:

```typescript
import { handleSignatureClick } from './routes/signature-click';
// In the router:
// GET /s/:slug
if (path.startsWith('/s/') && path.split('/').length === 3) {
  const slug = path.split('/')[2];
  return handleSignatureClick(request, slug, env);
}
```

**Exit criteria:** `/s/:slug` redirects correctly, click is logged.

**Commit:** `feat(agent): add signature variant click tracking worker route`

---

#### Task 1.8: Agent Setup Wizard Screen

**Files to create:**
- `app/agent/index.tsx`
- `app/agent/_layout.tsx`

**Step 1:** Create layout:

```typescript
// app/agent/_layout.tsx
import { Stack } from 'expo-router';

export default function AgentLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="dashboard" />
      <Stack.Screen name="inbox" />
      <Stack.Screen name="brief" />
      <Stack.Screen name="signature-lab" />
      <Stack.Screen name="campaigns" />
    </Stack>
  );
}
```

**Step 2:** Create the 4-step wizard (same pattern as onboarding screen):
- Step 0: Role template picker (4 cards with radio selection)
- Step 1: Tone selector + brand voice TextInput
- Step 2: Primary offer TextInput + CTA type picker
- Step 3: Authority level SegmentedButtons + guardrail switches
- On "Hire Agent": `createDefaultProfile()` + `saveProfile()` + navigate to dashboard

**Step 3:** Add agent tab to `app/(tabs)/_layout.tsx` or add Settings entry point

**Exit criteria:** Wizard completes, profile saved to Supabase, navigates to dashboard.

**Commit:** `feat(agent): add agent setup wizard screen`

---

#### Task 1.9: Agent Dashboard Screen

**Files to create:**
- `app/agent/dashboard.tsx`

**Sections:**
1. Agent status card (role title, tone, status: "Hired" badge)
2. Key metrics row (opens, clicks, CTR -- from latest brief or real-time query)
3. Pending tasks count with "View Inbox" button
4. Latest brief summary (first 3 bullets)
5. Quick action buttons: "New Variant", "View Analytics", "Edit Agent"

**Store usage:** `useAgentProfileStore`, `useAgentTasksStore`, `useAgentRunsStore`

**Exit criteria:** Dashboard renders with real data from stores.

**Commit:** `feat(agent): add agent dashboard screen`

---

#### Task 1.10: Work Inbox Screen

**Files to create:**
- `app/agent/inbox.tsx`

**Features:**
- FlatList of AgentTask items
- Each item: type icon, title, description, priority chip, created_at relative time
- Two action buttons per item: "Approve" (green), "Reject" (red)
- Pull-to-refresh
- Empty state: "Your agent hasn't proposed anything yet"

**Exit criteria:** Inbox displays tasks, approve/reject updates status in real time.

**Commit:** `feat(agent): add work inbox screen`

---

#### Task 1.11: Daily Brief Screen

**Files to create:**
- `app/agent/brief.tsx`

**Layout:**
- Key metrics banner (3 stat cards: opens, clicks, CTR with delta arrows)
- 5-bullet list with type-colored icons
- "Top Variant" highlight card
- "Recommended Action" bottom button
- Pull-to-refresh triggers `supabase.functions.invoke('agent-daily-brief')`

**Exit criteria:** Brief displays with real data.

**Commit:** `feat(agent): add daily brief screen`

---

#### Task 1.12: Signature Lab Screen

**Files to create:**
- `app/agent/signature-lab.tsx`

**Features:**
- Select parent signature (dropdown from existing signatures)
- List variants for selected signature, each showing: name, type badge, active toggle, click count
- "Create Variant" button opens form: name, type, CTA type, CTA label, CTA URL
- On create: generates HTML from parent signature config + variant overrides, creates tracking slug
- Tap variant to see: HTML preview (WebView), click chart (VictoryChart or simple bar chart)

**Exit criteria:** User can create 3 variants, each with a unique tracking slug and live HTML.

**Commit:** `feat(agent): add signature lab screen for variant management`

---

#### Task 1.13: `agent-daily-brief` Edge Function

**Files to create:**
- `supabase/functions/agent-daily-brief/index.ts`

**Logic:**
1. Authenticate user
2. Query `analytics_events` for last 24h and previous 24h (scoped to user's signatures)
3. Query `signature_variants` + `signature_clicks` for top variant
4. Query `agent_tasks` for pending count
5. Query `automation_rules` for stale/low performer counts
6. Call `generateDailyBrief()` pure function
7. Insert `agent_runs` record with output
8. Return brief to caller

**Exit criteria:** Edge function returns valid `DailyBrief` JSON.

**Commit:** `feat(agent): add daily brief edge function`

---

#### Task 1.14: `compute-daily-agg` Edge Function

**Files to create:**
- `supabase/functions/compute-daily-agg/index.ts`

**Logic:**
1. Called by cron (no auth needed, uses service role)
2. Calls `compute_daily_aggregates(CURRENT_DATE - 1)` SQL function
3. Returns row count

**Exit criteria:** Aggregation function runs successfully.

**Commit:** `feat(agent): add daily aggregation edge function`

---

#### Task 1.15: Plan Tier Gating

**Files to modify:**
- `lib/stores/plan.ts` -- add `agentEnabled` to `TierLimits`, add limits

**Changes to `TIER_LIMITS`:**

```typescript
// Add to TierLimits interface:
agentEnabled: boolean;
maxVariants: number;
maxCampaignsPerMonth: number;

// Add to each tier:
free:       { agentEnabled: false, maxVariants: 0,       maxCampaignsPerMonth: 0 },
pro:        { agentEnabled: true,  maxVariants: 3,       maxCampaignsPerMonth: 5 },
business:   { agentEnabled: true,  maxVariants: Infinity, maxCampaignsPerMonth: Infinity },
enterprise: { agentEnabled: true,  maxVariants: Infinity, maxCampaignsPerMonth: Infinity },
```

**Exit criteria:** `canUseFeature('agentEnabled')` returns correct value per plan.

**Commit:** `feat(agent): add agent feature gating to plan tiers`

---

#### Task 1.16: Tests for Phase 1

**Files to create:**
- `__tests__/agent/daily-brief.test.ts` (done in Task 1.4)
- `__tests__/agent/anomaly-detector.test.ts` (done in Task 1.5)
- `__tests__/agent/tracking-slug.test.ts` (done in Task 1.6)
- `__tests__/stores/agent-profile.test.ts`
- `__tests__/stores/agent-tasks.test.ts`
- `__tests__/stores/signature-variants.test.ts`
- `__tests__/screens/agent-setup.test.ts`
- `__tests__/screens/agent-dashboard.test.ts`
- `__tests__/screens/agent-inbox.test.ts`

**Pattern:** Follow existing test pattern with mocked supabase:

```typescript
jest.mock('../../lib/supabase', () => ({
  supabase: {
    from: jest.fn().mockReturnValue({
      select: jest.fn().mockReturnThis(),
      insert: jest.fn().mockReturnThis(),
      update: jest.fn().mockReturnThis(),
      delete: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      maybeSingle: jest.fn().mockResolvedValue({ data: null, error: null }),
      single: jest.fn().mockResolvedValue({ data: null, error: null }),
      order: jest.fn().mockResolvedValue({ data: [], error: null }),
    }),
    auth: { getSession: jest.fn(), getUser: jest.fn() },
    functions: { invoke: jest.fn() },
  },
}));
```

**Exit criteria:** All Phase 1 tests pass. Target: 20+ new tests across 9 files.

**Commit:** `test(agent): add comprehensive Phase 1 test suite`

---

### Phase 1 Exit Criteria Summary

| Criteria | Verification |
|---|---|
| User can create agent profile | Agent setup wizard saves to `agent_profiles` |
| Generate 3 signature variants with tracked CTAs | Signature Lab creates variants with tracking slugs |
| See click analytics per variant | Click tracking worker logs to `signature_clicks`, clicks store aggregates |
| Receive daily brief from real data | `agent-daily-brief` edge function returns 5-bullet brief |
| Plan gating works | Free users see "Upgrade" prompt, pro+ users access agent |

---

### PHASE 2: LLM-Enabled CampaignOps

**Exit Criteria:** Agent proposes signature variants and campaign drafts via LLM, user can approve/reject from inbox, approved tasks auto-execute.

---

#### Task 2.1: Agent Orchestrator Edge Function

**Files to create:**
- `supabase/functions/agent-orchestrator/index.ts`
- `supabase/functions/agent-orchestrator/prompts.ts`
- `supabase/functions/agent-orchestrator/tools.ts`

**Step 1:** Orchestrator core:

```typescript
// supabase/functions/agent-orchestrator/index.ts
// - Receives runType + context
// - Loads agent profile for user
// - Selects prompt template from prompts.ts
// - Calls Gemini API with tools from tools.ts
// - Parses structured output
// - Logs to agent_runs with cost tracking
// - Returns structured result
```

**Step 2:** Prompt templates:

```typescript
// supabase/functions/agent-orchestrator/prompts.ts
export const PROMPTS = {
  daily_brief: (context: BriefContext) => `
You are a ${context.roleTitle} agent with a ${context.tone} communication style.
Analyze these metrics and generate a daily brief with exactly 5 bullets...
${JSON.stringify(context.metrics)}
...`,

  campaign_draft: (context: CampaignContext) => `
You are proposing a campaign for ${context.primaryOffer}.
Brand voice: ${context.brandVoice}
Audience: ${JSON.stringify(context.icpDefinitions)}
...`,

  signature_variant: (context: VariantContext) => `
Generate a ${context.variantType} email signature variant.
Current signature config: ${JSON.stringify(context.currentConfig)}
CTA type: ${context.ctaType}
...`,
};
```

**Step 3:** Tool definitions for Gemini function calling:

```typescript
// supabase/functions/agent-orchestrator/tools.ts
export const AGENT_TOOLS = [
  {
    name: 'read_analytics',
    description: 'Read analytics data for a signature or campaign',
    parameters: { signatureId: 'string?', days: 'number', metric: 'string' },
  },
  {
    name: 'create_task',
    description: 'Create a task in the work inbox for user approval',
    parameters: { type: 'string', title: 'string', description: 'string', payload: 'object' },
  },
  {
    name: 'create_variant',
    description: 'Create a signature variant draft',
    parameters: { signatureId: 'string', variantType: 'string', ctaType: 'string', ctaLabel: 'string', ctaUrl: 'string' },
  },
  {
    name: 'store_memory',
    description: 'Store an insight or pattern for future reference',
    parameters: { type: 'string', key: 'string', value: 'object', confidence: 'number' },
  },
  {
    name: 'read_memory',
    description: 'Retrieve a stored insight or pattern',
    parameters: { type: 'string', key: 'string' },
  },
];
```

**Exit criteria:** Orchestrator processes requests, calls Gemini, returns structured output, logs costs.

**Commit:** `feat(agent): add LLM-powered agent orchestrator with prompt templates and tool calling`

---

#### Task 2.2: Approval Workflow Engine

**Files to create:**
- `lib/agent/approval-engine.ts`

**Logic:**
1. When a task is approved:
   - If `type === 'signature_update'`: extract variant config from payload, call `useSignatureVariantsStore.createVariant()`
   - If `type === 'campaign_draft'`: extract campaign config, call `useCampaignStore.createCampaign()`
   - If `type === 'variant_rollout'`: set winning variant weight to 100%, deactivate others
   - If `type === 'content_refresh'`: navigate user to editor with pre-filled config
2. Check authority level: if `semi-auto`, auto-approve low-priority tasks; if `auto`, auto-approve all
3. Respect guardrails: check daily send limits, variant caps before executing

**Files to modify:**
- `lib/stores/agent-tasks.ts` -- `approveTask()` calls approval engine

**Exit criteria:** Approving a `signature_update` task creates the variant. Approving a `campaign_draft` creates the campaign.

**Commit:** `feat(agent): add approval workflow engine for agent tasks`

---

#### Task 2.3: Enhanced Daily Brief (LLM)

**Files to modify:**
- `supabase/functions/agent-daily-brief/index.ts`

**Changes:**
- After computing deterministic brief, call `agent-orchestrator` with `run_type='daily_brief'`
- LLM generates natural-language bullets using analytics context + agent personality
- Fall back to deterministic brief if LLM call fails or budget exceeded

**Exit criteria:** Brief bullets are natural-language when LLM is available.

**Commit:** `feat(agent): enhance daily brief with LLM-generated insights`

---

#### Task 2.4: Campaign Builder UI Enhancements

**Files to create:**
- `app/agent/campaign-create.tsx`

**Files to modify:**
- `app/agent/campaigns.tsx`

**Features:**
- Step 1: Campaign name + content type
- Step 2: Add variants (A/B) with content config per variant
- Step 3: Audience definition (use cohorts from analytics extensions)
- Step 4: Schedule (reuse existing schedule types)
- Step 5: Goals (target CTR, target clicks, target conversions)
- Step 6: Review + launch

**Exit criteria:** User can create a campaign with 2 variants and audience targeting.

**Commit:** `feat(agent): add enhanced campaign builder with variants and audience targeting`

---

#### Task 2.5: Agent Memory Store Integration

**Files to create:**
- `lib/stores/agent-memory.ts`

**Logic:**
- After each `agent-orchestrator` run, store insights as memories
- Before each run, load relevant memories as context
- Memories have confidence scores and expiration
- Agent learns preferences over time (e.g., "user prefers direct CTAs", "Tuesday campaigns perform best")

**Exit criteria:** Memory persists across runs, is included in orchestrator context.

**Commit:** `feat(agent): add persistent agent memory for cross-run context`

---

#### Task 2.6: Phase 2 Tests

**Files to create:**
- `__tests__/agent/approval-engine.test.ts`
- `__tests__/agent/orchestrator.test.ts` (mock Gemini API)
- `__tests__/stores/agent-memory.test.ts`
- `__tests__/screens/campaign-create.test.ts`

**Exit criteria:** 15+ new tests, all passing.

**Commit:** `test(agent): add Phase 2 test suite for LLM orchestrator and approval engine`

---

### Phase 2 Exit Criteria Summary

| Criteria | Verification |
|---|---|
| Agent proposes signature variants via LLM | Orchestrator creates `signature_update` tasks |
| Agent proposes campaign drafts | Orchestrator creates `campaign_draft` tasks |
| Approval workflow executes tasks | Approving task creates variant or campaign |
| Authority levels respected | Semi-auto approves low-priority, auto approves all |
| Guardrails enforced | Send limits and variant caps checked |
| Cost tracking works | `agent_runs.llm_tokens_used` and `llm_cost_usd` populated |

---

### PHASE 3: Automation + Experiments

**Exit Criteria:** A/B experiments run autonomously, variant rollout is automated, weekly experiment evaluation runs on cron.

---

#### Task 3.1: A/B Experiment Engine

**Files to create:**
- `lib/agent/experiment-engine.ts`
- `__tests__/agent/experiment-engine.test.ts`

**Logic:**

```typescript
// lib/agent/experiment-engine.ts

export interface ExperimentArm {
  variantId: string;
  name: string;
  impressions: number;
  conversions: number; // clicks for signatures, opens for campaigns
  isControl: boolean;
}

export interface ExperimentResult {
  isSignificant: boolean;
  pValue: number;
  zScore: number;
  winnerId: string | null;
  winnerName: string | null;
  liftPercent: number | null;
  sampleSufficient: boolean;
  recommendation: 'promote_winner' | 'extend' | 'stop' | 'inconclusive';
}

const MIN_SAMPLE_SIZE = 100; // per arm
const SIGNIFICANCE_LEVEL = 0.05;

export function evaluateExperiment(arms: ExperimentArm[]): ExperimentResult {
  const control = arms.find(a => a.isControl);
  const treatments = arms.filter(a => !a.isControl);

  if (!control || treatments.length === 0) {
    return { isSignificant: false, pValue: 1, zScore: 0, winnerId: null, winnerName: null, liftPercent: null, sampleSufficient: false, recommendation: 'inconclusive' };
  }

  const sampleSufficient = control.impressions >= MIN_SAMPLE_SIZE &&
    treatments.every(t => t.impressions >= MIN_SAMPLE_SIZE);

  // Compare best treatment to control
  const bestTreatment = treatments.reduce((best, t) => {
    const tRate = t.impressions > 0 ? t.conversions / t.impressions : 0;
    const bRate = best.impressions > 0 ? best.conversions / best.impressions : 0;
    return tRate > bRate ? t : best;
  });

  const pC = control.impressions > 0 ? control.conversions / control.impressions : 0;
  const pT = bestTreatment.impressions > 0 ? bestTreatment.conversions / bestTreatment.impressions : 0;
  const nC = control.impressions;
  const nT = bestTreatment.impressions;

  // Pooled proportion z-test
  const pPool = (control.conversions + bestTreatment.conversions) / (nC + nT);
  const se = Math.sqrt(pPool * (1 - pPool) * (1 / nC + 1 / nT));
  const zScore = se > 0 ? (pT - pC) / se : 0;
  const pValue = 2 * (1 - normalCdf(Math.abs(zScore))); // two-tailed

  const isSignificant = pValue < SIGNIFICANCE_LEVEL;
  const liftPercent = pC > 0 ? Math.round(((pT - pC) / pC) * 10000) / 100 : null;

  let recommendation: ExperimentResult['recommendation'];
  if (!sampleSufficient) {
    recommendation = 'extend';
  } else if (isSignificant && pT > pC) {
    recommendation = 'promote_winner';
  } else if (isSignificant && pC > pT) {
    recommendation = 'stop'; // control wins, stop treatment
  } else {
    recommendation = 'inconclusive';
  }

  return {
    isSignificant,
    pValue: Math.round(pValue * 10000) / 10000,
    zScore: Math.round(zScore * 100) / 100,
    winnerId: isSignificant ? (pT > pC ? bestTreatment.variantId : control.variantId) : null,
    winnerName: isSignificant ? (pT > pC ? bestTreatment.name : control.name) : null,
    liftPercent,
    sampleSufficient,
    recommendation,
  };
}

// Standard normal CDF approximation (Abramowitz and Stegun)
function normalCdf(x: number): number {
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741;
  const a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x);
  const t = 1.0 / (1.0 + p * absX);
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-absX * absX / 2);
  return 0.5 * (1.0 + sign * y);
}
```

**Tests:** Cover significant win, significant loss, insufficient sample, tied results, no control.

**Exit criteria:** Experiment evaluation is statistically correct.

**Commit:** `feat(agent): add A/B experiment evaluation engine with z-test`

---

#### Task 3.2: Variant Assignment (Consistent Bucketing)

**Files to create:**
- `lib/agent/variant-assigner.ts`
- `__tests__/agent/variant-assigner.test.ts`

**Logic:**

```typescript
// lib/agent/variant-assigner.ts
export function assignVariant(
  recipientHash: string,
  variants: Array<{ id: string; weight: number; isActive: boolean }>,
  strategy: 'random' | 'user_bucket' | 'day_of_week' | 'round_robin',
): string {
  const active = variants.filter(v => v.isActive);
  if (active.length === 0) throw new Error('No active variants');
  if (active.length === 1) return active[0].id;

  switch (strategy) {
    case 'user_bucket': {
      // Deterministic: same recipient always gets same variant
      let hash = 0;
      for (let i = 0; i < recipientHash.length; i++) {
        hash = ((hash << 5) - hash + recipientHash.charCodeAt(i)) | 0;
      }
      const bucket = Math.abs(hash) % 100;
      let cumWeight = 0;
      for (const v of active) {
        cumWeight += v.weight;
        if (bucket < cumWeight) return v.id;
      }
      return active[active.length - 1].id;
    }
    case 'day_of_week': {
      const dayIndex = new Date().getDay(); // 0-6
      return active[dayIndex % active.length].id;
    }
    case 'round_robin': {
      // Based on minute of day for approximate round-robin
      const minuteOfDay = new Date().getHours() * 60 + new Date().getMinutes();
      return active[minuteOfDay % active.length].id;
    }
    case 'random':
    default: {
      // Weighted random
      const totalWeight = active.reduce((sum, v) => sum + v.weight, 0);
      let rand = Math.random() * totalWeight;
      for (const v of active) {
        rand -= v.weight;
        if (rand <= 0) return v.id;
      }
      return active[active.length - 1].id;
    }
  }
}
```

**Exit criteria:** Bucketing is deterministic for `user_bucket`, proportional for `random`.

**Commit:** `feat(agent): add variant assignment with consistent bucketing`

---

#### Task 3.3: `agent-experiment-eval` Edge Function

**Files to create:**
- `supabase/functions/agent-experiment-eval/index.ts`

**Logic:**
1. For each signature with `is_control=true` variant (indicating active experiment):
   - Load all variants for that signature
   - Load click counts per variant from `signature_clicks`
   - Call `evaluateExperiment()` from lib
   - If `recommendation === 'promote_winner'`: create `variant_rollout` task
   - If experiment running > 14 days with `recommendation === 'inconclusive'`: create recommendation task to extend or stop
2. Same for `campaign_variants` with `is_control=true`
3. Log run to `agent_runs`

**Cron:** Daily at 06:00 UTC.

**Exit criteria:** Experiment evaluation creates appropriate tasks.

**Commit:** `feat(agent): add automated experiment evaluation edge function`

---

#### Task 3.4: Variant Rollout Automation

**Files to create:**
- `lib/agent/rollout-engine.ts`

**Logic:**
When a `variant_rollout` task is approved:
1. Set winner variant `weight=100`, all others `weight=0`
2. Optionally deactivate losing variants
3. Store experiment result in `agent_memory` for future reference
4. Create notification: "Variant X promoted as winner (+Y% lift)"

**Exit criteria:** Rollout executes when task approved, variant weights updated.

**Commit:** `feat(agent): add automated variant rollout engine`

---

#### Task 3.5: Phase 3 Tests

**Files to create:**
- `__tests__/agent/experiment-engine.test.ts`
- `__tests__/agent/variant-assigner.test.ts`
- `__tests__/agent/rollout-engine.test.ts`

**Exit criteria:** 15+ new tests, all passing.

**Commit:** `test(agent): add Phase 3 test suite for experiment and rollout engine`

---

### Phase 3 Exit Criteria Summary

| Criteria | Verification |
|---|---|
| A/B experiments evaluate correctly | z-test produces correct significance results |
| Variant assignment is consistent | Same recipient_hash always gets same variant in user_bucket mode |
| Experiment evaluation runs on cron | Edge function creates tasks from experiment results |
| Rollout executes on approval | Winner variant promoted, losers deactivated |

---

### PHASE 4: Provider Integrations + GTM Polish

**Exit Criteria:** Agent integrates with external services (email, social), onboarding is polished, demo-ready flow works end-to-end.

---

#### Task 4.1: Weekly Strategy Generator

**Files to create:**
- `supabase/functions/agent-weekly-strategy/index.ts`

**Logic:**
1. Aggregate past week's performance (opens, clicks, CTR, top/bottom performers)
2. Load agent profile (brand voice, ICP, primary offer)
3. Load agent memories for patterns
4. Call `agent-orchestrator` with `run_type='weekly_strategy'`
5. LLM generates 3-5 campaign proposals with titles, content types, audiences, schedules
6. Store each proposal as `campaign_draft` task

**Cron:** Weekly, Monday at 09:00 in user's timezone.

**Exit criteria:** 3+ campaign draft tasks appear in inbox each Monday.

**Commit:** `feat(agent): add weekly strategy generator`

---

#### Task 4.2: Monthly Recalibration

**Files to create:**
- `supabase/functions/agent-monthly-recalibration/index.ts`

**Logic:**
1. Analyze past month's performance trends
2. Compare to previous month
3. Generate strategic recommendations (audience shift, tone adjustment, new CTAs)
4. Store updated baselines in `agent_memory`
5. Create `recommendation` tasks

**Cron:** Monthly, 1st of month at 10:00 in user's timezone.

**Exit criteria:** Monthly report generates with trend analysis.

**Commit:** `feat(agent): add monthly recalibration`

---

#### Task 4.3: Funnel & Cohort Computation

**Files to create:**
- `supabase/functions/compute-funnels/index.ts`
- `supabase/functions/compute-cohorts/index.ts`

**Logic:**
- Funnels: for each active funnel definition, compute step-by-step conversion rates from `analytics_events`
- Cohorts: for each dynamic cohort, recompute member_hashes based on criteria against recent events

**Cron:** Daily at 02:00 UTC.

**Exit criteria:** Funnel results and cohort memberships are fresh daily.

**Commit:** `feat(agent): add funnel and cohort computation functions`

---

#### Task 4.4: Analytics Brain UI

**Files to create:**
- `app/agent/insights.tsx`

**Features:**
- Insight cards from `agent_memory` (type='insight')
- Funnel visualization (step bars with conversion percentages)
- Cohort sizes and trends
- Anomaly history timeline

**Exit criteria:** Insights screen shows real data.

**Commit:** `feat(agent): add analytics brain insights screen`

---

#### Task 4.5: Polished Onboarding Flow

**Files to modify:**
- `app/onboarding/index.tsx` -- add agent setup as optional final step
- `app/agent/index.tsx` -- polish wizard with animations, illustrations

**Exit criteria:** New users can optionally hire an agent during onboarding.

**Commit:** `feat(agent): integrate agent setup into onboarding flow`

---

#### Task 4.6: Cron Schedule Setup

**Files to create:**
- `supabase/migrations/20260303100006_cron_schedules.sql`

```sql
-- Requires pg_cron extension (enabled in Supabase dashboard)
SELECT cron.schedule('daily-agg', '0 1 * * *', $$
  SELECT net.http_post(
    url := current_setting('app.settings.supabase_url') || '/functions/v1/compute-daily-agg',
    headers := jsonb_build_object('Authorization', 'Bearer ' || current_setting('app.settings.service_role_key')),
    body := '{}'::jsonb
  );
$$);

SELECT cron.schedule('anomaly-check', '0 * * * *', $$
  -- Hourly anomaly check for all users with active agent
  SELECT net.http_post(
    url := current_setting('app.settings.supabase_url') || '/functions/v1/agent-anomaly-check',
    headers := jsonb_build_object('Authorization', 'Bearer ' || current_setting('app.settings.service_role_key')),
    body := '{}'::jsonb
  );
$$);

SELECT cron.schedule('experiment-eval', '0 6 * * *', $$
  SELECT net.http_post(
    url := current_setting('app.settings.supabase_url') || '/functions/v1/agent-experiment-eval',
    headers := jsonb_build_object('Authorization', 'Bearer ' || current_setting('app.settings.service_role_key')),
    body := '{}'::jsonb
  );
$$);

SELECT cron.schedule('weekly-strategy', '0 14 * * 1', $$
  -- Monday 9AM ET = 14:00 UTC
  SELECT net.http_post(
    url := current_setting('app.settings.supabase_url') || '/functions/v1/agent-weekly-strategy',
    headers := jsonb_build_object('Authorization', 'Bearer ' || current_setting('app.settings.service_role_key')),
    body := '{}'::jsonb
  );
$$);

SELECT cron.schedule('compute-funnels', '0 2 * * *', $$
  SELECT net.http_post(
    url := current_setting('app.settings.supabase_url') || '/functions/v1/compute-funnels',
    headers := jsonb_build_object('Authorization', 'Bearer ' || current_setting('app.settings.service_role_key')),
    body := '{}'::jsonb
  );
$$);
```

**Exit criteria:** Cron jobs are registered and firing.

**Commit:** `feat(agent): add pg_cron schedules for agent automation`

---

#### Task 4.7: Final Test Suite

**Files to create:**
- `__tests__/agent/integration.test.ts` -- end-to-end flow: create agent -> generate variants -> simulate clicks -> run brief
- `__tests__/agent/weekly-strategy.test.ts`
- `__tests__/screens/agent-insights.test.ts`

**Exit criteria:** Full test suite passes. Target: 50+ new tests total across all phases.

**Commit:** `test(agent): add final integration and Phase 4 test suite`

---

### Phase 4 Exit Criteria Summary

| Criteria | Verification |
|---|---|
| Weekly strategy generates campaign proposals | Monday cron produces 3+ tasks |
| Monthly recalibration updates baselines | Memory store has fresh baselines |
| Funnels compute correctly | Funnel results show step conversions |
| Cohorts recompute dynamically | Cohort member counts update daily |
| Cron jobs are registered | `SELECT * FROM cron.job` shows all scheduled jobs |
| Onboarding integrates agent | New users see agent setup option |
| End-to-end flow works | Create agent -> approve task -> variant created -> clicks tracked -> brief shows data |

---

## Summary: Files Created/Modified by Phase

### Phase 1 (18 files created, 3 modified)

**Created:**
- `supabase/migrations/20260303100001_agent_core.sql`
- `supabase/migrations/20260303100002_signature_variants.sql`
- `supabase/migrations/20260303100003_campaign_variants.sql`
- `supabase/migrations/20260303100004_analytics_extensions.sql`
- `supabase/migrations/20260303100005_plan_agent_tier.sql`
- `lib/types/agent.ts`
- `lib/stores/agent-profile.ts`
- `lib/stores/agent-tasks.ts`
- `lib/stores/agent-runs.ts`
- `lib/stores/signature-variants.ts`
- `lib/stores/signature-clicks.ts`
- `lib/agent/daily-brief.ts`
- `lib/agent/anomaly-detector.ts`
- `lib/agent/tracking-slug.ts`
- `workers/src/routes/signature-click.ts`
- `supabase/functions/agent-daily-brief/index.ts`
- `supabase/functions/compute-daily-agg/index.ts`
- `app/agent/_layout.tsx`
- `app/agent/index.tsx`
- `app/agent/dashboard.tsx`
- `app/agent/inbox.tsx`
- `app/agent/brief.tsx`
- `app/agent/signature-lab.tsx`

**Modified:**
- `lib/types/index.ts` (add agent export)
- `lib/stores/plan.ts` (add agent tier limits)
- `workers/src/index.ts` (add `/s/:slug` route)
- `app/(tabs)/_layout.tsx` (add agent tab)

**Tests (9 files):**
- `__tests__/agent/daily-brief.test.ts`
- `__tests__/agent/anomaly-detector.test.ts`
- `__tests__/agent/tracking-slug.test.ts`
- `__tests__/stores/agent-profile.test.ts`
- `__tests__/stores/agent-tasks.test.ts`
- `__tests__/stores/signature-variants.test.ts`
- `__tests__/screens/agent-setup.test.ts`
- `__tests__/screens/agent-dashboard.test.ts`
- `__tests__/screens/agent-inbox.test.ts`

### Phase 2 (8 files created, 2 modified)

**Created:**
- `supabase/functions/agent-orchestrator/index.ts`
- `supabase/functions/agent-orchestrator/prompts.ts`
- `supabase/functions/agent-orchestrator/tools.ts`
- `lib/agent/approval-engine.ts`
- `lib/stores/agent-memory.ts`
- `lib/stores/campaign-variants.ts`
- `app/agent/campaign-create.tsx`

**Modified:**
- `lib/stores/agent-tasks.ts` (add approval engine call)
- `supabase/functions/agent-daily-brief/index.ts` (add LLM enhancement)

**Tests (4 files):**
- `__tests__/agent/approval-engine.test.ts`
- `__tests__/agent/orchestrator.test.ts`
- `__tests__/stores/agent-memory.test.ts`
- `__tests__/screens/campaign-create.test.ts`

### Phase 3 (4 files created, 0 modified)

**Created:**
- `lib/agent/experiment-engine.ts`
- `lib/agent/variant-assigner.ts`
- `lib/agent/rollout-engine.ts`
- `supabase/functions/agent-experiment-eval/index.ts`

**Tests (3 files):**
- `__tests__/agent/experiment-engine.test.ts`
- `__tests__/agent/variant-assigner.test.ts`
- `__tests__/agent/rollout-engine.test.ts`

### Phase 4 (7 files created, 2 modified)

**Created:**
- `supabase/functions/agent-weekly-strategy/index.ts`
- `supabase/functions/agent-monthly-recalibration/index.ts`
- `supabase/functions/compute-funnels/index.ts`
- `supabase/functions/compute-cohorts/index.ts`
- `supabase/migrations/20260303100006_cron_schedules.sql`
- `app/agent/insights.tsx`

**Modified:**
- `app/onboarding/index.tsx` (add agent step)
- `app/agent/index.tsx` (polish)

**Tests (3 files):**
- `__tests__/agent/integration.test.ts`
- `__tests__/agent/weekly-strategy.test.ts`
- `__tests__/screens/agent-insights.test.ts`

---

## Total New Files: ~50 (including tests)
## Total New Tests: ~50+ across 19 test files
## Estimated Commits: 25-30

---

## Dependency Graph

```
Phase 1 Tasks (can be partially parallelized):
  1.1 (migrations) ──┬──> 1.2 (types) ──> 1.3 (stores) ──┬──> 1.8-1.12 (screens)
                      │                                     │
                      └──> 1.7 (worker route)               ├──> 1.4 (daily brief lib)
                                                            ├──> 1.5 (anomaly lib)
                                                            └──> 1.6 (tracking slug lib)
                                                            │
                                                            └──> 1.13-1.14 (edge functions)
                                                            │
                                                            └──> 1.15 (plan gating)
                                                            │
                                                            └──> 1.16 (tests)

Phase 2 Tasks (sequential, depends on all of Phase 1):
  2.1 (orchestrator) ──> 2.2 (approval engine) ──> 2.3 (enhanced brief) ──> 2.4 (campaign UI)
                                                                           │
                                                                           └──> 2.5 (memory)
                                                                           │
                                                                           └──> 2.6 (tests)

Phase 3 Tasks (depends on Phase 2):
  3.1 (experiment engine) ──> 3.2 (variant assigner) ──> 3.3 (eval edge fn) ──> 3.4 (rollout)
                                                                                 │
                                                                                 └──> 3.5 (tests)

Phase 4 Tasks (depends on Phase 3):
  4.1 (weekly strategy) ──┐
  4.2 (monthly recalib) ──┤
  4.3 (funnels/cohorts) ──┼──> 4.4 (insights UI) ──> 4.5 (onboarding) ──> 4.6 (cron) ──> 4.7 (tests)
```

---

## Risk Mitigation

| Risk | Mitigation |
|---|---|
| Gemini API costs spiral | Budget guard in `agent_profiles.guardrails.maxDailyLlmCalls`, cost tracking in `agent_runs` |
| LLM outputs garbage | Phase 1 has zero LLM dependency; Phase 2+ has deterministic fallback |
| Agent creates spam | Guardrails enforce `maxSendsPerDay`, approval workflow blocks auto-execution |
| A/B test underpowered | Min sample guard (100/arm), experiment extends rather than false-declares |
| Cron jobs overwhelm DB | Rate limiting per user, batch processing, daily agg reduces query load |
| Breaking existing features | Agent system is additive -- new tables, new screens, new routes; existing flows untouched |
| Plan tier enforcement | All agent features gated behind `canUseFeature('agentEnabled')` check |
