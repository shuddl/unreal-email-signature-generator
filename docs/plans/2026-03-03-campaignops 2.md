# CampaignOps — AI Marketing Agent Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a digital marketing operations agent inside the iOS app that interprets analytics, generates tracked email signatures, and runs campaign operations on an Observe → Hypothesize → Create → Ship → Measure → Improve loop.

**Architecture:** iOS frontend (Expo/React Native) + existing Supabase backend + new agent orchestration layer + enhanced Cloudflare Workers for link attribution. Agent "profile" stored in Supabase, orchestration jobs run as Supabase edge functions on cadence.

**Tech Stack:** Expo SDK 54, React Native Paper, Zustand, Supabase (Postgres + Edge Functions), Cloudflare Workers (link tracking), Anthropic Claude API (Phase 2+)

---

## Phase 1 — Agent MVP (No LLM required)

### Exit Criteria
User can: create agent profile → generate 3 signature variants with tracked CTAs → see click analytics → receive daily brief from real data.

---

### Task 1: Database Migrations (Phase 1 Tables)

**Files:**
- Create: `supabase/migrations/20260303000001_agent_core.sql`
- Create: `supabase/migrations/20260303000002_signature_variants.sql`
- Create: `supabase/migrations/20260303000003_link_tracking.sql`

**Step 1: Write agent_core migration**

```sql
-- supabase/migrations/20260303000001_agent_core.sql
create table if not exists public.agent_profiles (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null unique,
  role_title text not null default 'Growth Marketer',
  role_template text not null default 'founder',
  tone text not null default 'direct' check (tone in ('direct','warm','minimal','playful','premium')),
  authority_level text not null default 'suggest' check (authority_level in ('suggest','semi-auto','auto')),
  work_hours jsonb not null default '{"frequency":"daily","timezone":"UTC"}',
  brand_voice text,
  banned_phrases text[] default '{}',
  icp_definitions jsonb default '[]',
  primary_offer text,
  guardrails jsonb not null default '{"max_sends_per_day":50,"require_approval_for_signature":true,"require_approval_for_campaign":true}',
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

create table if not exists public.agent_tasks (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  type text not null check (type in ('signature_update','campaign_draft','brief','experiment','recommendation')),
  title text not null,
  description text,
  status text not null default 'pending' check (status in ('pending','approved','rejected','completed','in_progress')),
  priority integer default 5,
  payload jsonb default '{}',
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

create table if not exists public.agent_runs (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  run_type text not null check (run_type in ('daily_brief','anomaly_check','experiment_eval','weekly_strategy')),
  started_at timestamptz default now() not null,
  completed_at timestamptz,
  output jsonb default '{}',
  error text
);

-- RLS
alter table public.agent_profiles enable row level security;
alter table public.agent_tasks enable row level security;
alter table public.agent_runs enable row level security;

create policy "users own agent_profiles" on public.agent_profiles
  for all using (auth.uid() = user_id);
create policy "users own agent_tasks" on public.agent_tasks
  for all using (auth.uid() = user_id);
create policy "users own agent_runs" on public.agent_runs
  for all using (auth.uid() = user_id);
```

**Step 2: Write signature_variants migration**

```sql
-- supabase/migrations/20260303000002_signature_variants.sql
create table if not exists public.signature_variants (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  signature_id uuid references public.signatures(id) on delete cascade not null,
  name text not null,
  variant_type text not null default 'outbound' check (variant_type in ('outbound','support','investor','recruiting','custom')),
  html text not null,
  cta_type text check (cta_type in ('book_call','case_study','download','waitlist','follow','custom')),
  cta_label text,
  cta_destination_url text,
  tracking_slug text unique,
  is_active boolean default true,
  is_control boolean default false,
  weight integer default 50 check (weight between 0 and 100),
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

alter table public.signature_variants enable row level security;
create policy "users own signature_variants" on public.signature_variants
  for all using (auth.uid() = user_id);
```

**Step 3: Write link_tracking migration**

```sql
-- supabase/migrations/20260303000003_link_tracking.sql
create table if not exists public.signature_clicks (
  id uuid default gen_random_uuid() primary key,
  variant_id uuid references public.signature_variants(id) on delete set null,
  tracking_slug text not null,
  clicked_at timestamptz default now() not null,
  referrer text,
  device_type text,
  ip_hash text,
  utm_source text,
  utm_medium text,
  utm_campaign text
);

-- clicks are append-only, users can read their own variant clicks
alter table public.signature_clicks enable row level security;
create policy "users read their clicks" on public.signature_clicks
  for select using (
    variant_id in (
      select id from public.signature_variants where user_id = auth.uid()
    )
  );
-- inserts from worker (service role), no user insert needed
```

**Step 4: Apply migrations**

```bash
cd /Users/spencerpro/Desktop/email-signature-generator-analytics-too-ios
npx supabase db push
```

Expected: migrations applied, no errors.

**Step 5: Regenerate TypeScript types**

```bash
npx supabase gen types typescript --local > lib/supabase-types.generated.ts
```

**Step 6: Commit**

```bash
git add supabase/migrations/
git commit -m "feat(agent): add Phase 1 database migrations for agent core, signature variants, link tracking"
```

---

### Task 2: Zustand Stores for Agent

**Files:**
- Create: `lib/stores/agent-profile.ts`
- Create: `lib/stores/agent-tasks.ts`
- Create: `lib/stores/signature-variants.ts`
- Create: `lib/stores/link-tracking.ts`

**Step 1: Write agent-profile store**

```typescript
// lib/stores/agent-profile.ts
import { create } from 'zustand';
import { supabase } from '../supabase';

export interface AgentProfile {
  id: string;
  userId: string;
  roleTitle: string;
  roleTemplate: 'founder' | 'coach' | 'agency' | 'recruiter';
  tone: 'direct' | 'warm' | 'minimal' | 'playful' | 'premium';
  authorityLevel: 'suggest' | 'semi-auto' | 'auto';
  workHours: { frequency: string; timezone: string };
  brandVoice: string | null;
  bannedPhrases: string[];
  icpDefinitions: Array<{ name: string; description: string }>;
  primaryOffer: string | null;
  guardrails: {
    maxSendsPerDay: number;
    requireApprovalForSignature: boolean;
    requireApprovalForCampaign: boolean;
  };
}

interface AgentProfileStore {
  profile: AgentProfile | null;
  isLoading: boolean;
  error: string | null;
  loadProfile: () => Promise<void>;
  saveProfile: (updates: Partial<AgentProfile>) => Promise<void>;
  createDefaultProfile: (roleTemplate: AgentProfile['roleTemplate']) => Promise<void>;
}

const ROLE_DEFAULTS: Record<AgentProfile['roleTemplate'], Partial<AgentProfile>> = {
  founder: { roleTitle: 'Founder GTM Ops', tone: 'direct', primaryOffer: null },
  coach: { roleTitle: 'Coaching Business Ops', tone: 'warm', primaryOffer: null },
  agency: { roleTitle: 'Agency SDR Ops', tone: 'premium', primaryOffer: null },
  recruiter: { roleTitle: 'Talent Acquisition Ops', tone: 'minimal', primaryOffer: null },
};

export const useAgentProfileStore = create<AgentProfileStore>((set, get) => ({
  profile: null,
  isLoading: false,
  error: null,

  loadProfile: async () => {
    set({ isLoading: true, error: null });
    const { data, error } = await (supabase.from as any)('agent_profiles')
      .select('*')
      .maybeSingle();
    if (error) { set({ error: error.message, isLoading: false }); return; }
    if (!data) { set({ profile: null, isLoading: false }); return; }
    set({
      profile: {
        id: data.id,
        userId: data.user_id,
        roleTitle: data.role_title,
        roleTemplate: data.role_template,
        tone: data.tone,
        authorityLevel: data.authority_level,
        workHours: data.work_hours,
        brandVoice: data.brand_voice,
        bannedPhrases: data.banned_phrases ?? [],
        icpDefinitions: data.icp_definitions ?? [],
        primaryOffer: data.primary_offer,
        guardrails: {
          maxSendsPerDay: data.guardrails?.max_sends_per_day ?? 50,
          requireApprovalForSignature: data.guardrails?.require_approval_for_signature ?? true,
          requireApprovalForCampaign: data.guardrails?.require_approval_for_campaign ?? true,
        },
      },
      isLoading: false,
    });
  },

  saveProfile: async (updates) => {
    set({ isLoading: true, error: null });
    const profile = get().profile;
    const row = {
      role_title: updates.roleTitle ?? profile?.roleTitle,
      role_template: updates.roleTemplate ?? profile?.roleTemplate,
      tone: updates.tone ?? profile?.tone,
      authority_level: updates.authorityLevel ?? profile?.authorityLevel,
      work_hours: updates.workHours ?? profile?.workHours,
      brand_voice: updates.brandVoice ?? profile?.brandVoice,
      banned_phrases: updates.bannedPhrases ?? profile?.bannedPhrases,
      icp_definitions: updates.icpDefinitions ?? profile?.icpDefinitions,
      primary_offer: updates.primaryOffer ?? profile?.primaryOffer,
      guardrails: updates.guardrails ? {
        max_sends_per_day: updates.guardrails.maxSendsPerDay,
        require_approval_for_signature: updates.guardrails.requireApprovalForSignature,
        require_approval_for_campaign: updates.guardrails.requireApprovalForCampaign,
      } : undefined,
      updated_at: new Date().toISOString(),
    };
    const { error } = profile
      ? await (supabase.from as any)('agent_profiles').update(row).eq('id', profile.id)
      : await (supabase.from as any)('agent_profiles').insert(row);
    if (error) { set({ error: error.message, isLoading: false }); return; }
    await get().loadProfile();
  },

  createDefaultProfile: async (roleTemplate) => {
    const defaults = ROLE_DEFAULTS[roleTemplate];
    await get().saveProfile({ roleTemplate, ...defaults });
  },
}));
```

**Step 2: Write agent-tasks store** (create `lib/stores/agent-tasks.ts` with load/approve/reject/create actions)

**Step 3: Write signature-variants store** (create `lib/stores/signature-variants.ts` with load/create/toggle/delete)

**Step 4: Write link-tracking store** (create `lib/stores/link-tracking.ts` with loadClicksForVariant returning aggregates)

**Step 5: Run tests to verify stores exist**

```bash
cd /Users/spencerpro/Desktop/email-signature-generator-analytics-too-ios
npx jest --testPathPattern="agent" --passWithNoTests
```

**Step 6: Commit**

```bash
git add lib/stores/agent-profile.ts lib/stores/agent-tasks.ts lib/stores/signature-variants.ts lib/stores/link-tracking.ts
git commit -m "feat(agent): add Zustand stores for agent profile, tasks, signature variants, link tracking"
```

---

### Task 3: Agent Profile Screen (One-Screen Setup Wizard)

**Files:**
- Create: `app/agent/index.tsx` (profile + setup wizard)
- Create: `app/agent/profile.tsx` (edit profile)

**Step 1: Write agent setup wizard screen**

Screen flow: role template picker → tone slider → primary offer input → authority level → done.

```typescript
// app/agent/index.tsx
import { View, ScrollView, StyleSheet } from 'react-native';
import { Appbar, Card, Text, Button, SegmentedButtons, TextInput, Chip } from 'react-native-paper';
import { router } from 'expo-router';
import { useAgentProfileStore } from '../../lib/stores/agent-profile';
import { useEffect, useState } from 'react';

const ROLE_TEMPLATES = [
  { value: 'founder', label: 'Founder', description: 'GTM + growth ops' },
  { value: 'coach', label: 'Coach', description: 'Warm, relationship-driven' },
  { value: 'agency', label: 'Agency', description: 'SDR + outbound ops' },
  { value: 'recruiter', label: 'Recruiter', description: 'Talent acquisition' },
] as const;

export default function AgentSetupScreen() {
  const { profile, isLoading, loadProfile, createDefaultProfile, saveProfile } = useAgentProfileStore();
  const [step, setStep] = useState(0);
  const [roleTemplate, setRoleTemplate] = useState<'founder' | 'coach' | 'agency' | 'recruiter'>('founder');
  const [tone, setTone] = useState<'direct' | 'warm' | 'minimal' | 'playful' | 'premium'>('direct');
  const [primaryOffer, setPrimaryOffer] = useState('');
  const [authorityLevel, setAuthorityLevel] = useState<'suggest' | 'semi-auto' | 'auto'>('suggest');

  useEffect(() => { loadProfile(); }, []);

  if (profile) {
    router.replace('/agent/dashboard' as any);
    return null;
  }

  const handleFinish = async () => {
    await createDefaultProfile(roleTemplate);
    await saveProfile({ tone, primaryOffer: primaryOffer || null, authorityLevel });
    router.replace('/agent/dashboard' as any);
  };

  return (
    <View style={styles.container}>
      <Appbar.Header><Appbar.Content title="Hire Your Agent" /></Appbar.Header>
      <ScrollView contentContainerStyle={styles.content}>
        {step === 0 && (
          <Card>
            <Card.Title title="Pick a role template" />
            <Card.Content>
              {ROLE_TEMPLATES.map(t => (
                <Chip key={t.value} selected={roleTemplate === t.value}
                  onPress={() => setRoleTemplate(t.value)} style={styles.chip}>
                  {t.label} — {t.description}
                </Chip>
              ))}
            </Card.Content>
            <Card.Actions><Button onPress={() => setStep(1)}>Next</Button></Card.Actions>
          </Card>
        )}
        {step === 1 && (
          <Card>
            <Card.Title title="Choose your tone" />
            <Card.Content>
              <SegmentedButtons value={tone}
                onValueChange={v => setTone(v as typeof tone)}
                buttons={[
                  { value: 'direct', label: 'Direct' },
                  { value: 'warm', label: 'Warm' },
                  { value: 'minimal', label: 'Minimal' },
                ]} />
            </Card.Content>
            <Card.Actions>
              <Button onPress={() => setStep(0)}>Back</Button>
              <Button onPress={() => setStep(2)}>Next</Button>
            </Card.Actions>
          </Card>
        )}
        {step === 2 && (
          <Card>
            <Card.Title title="What's your primary offer?" />
            <Card.Content>
              <TextInput label="e.g. Book a strategy call, Download the guide"
                value={primaryOffer} onChangeText={setPrimaryOffer} />
            </Card.Content>
            <Card.Actions>
              <Button onPress={() => setStep(1)}>Back</Button>
              <Button onPress={() => setStep(3)}>Next</Button>
            </Card.Actions>
          </Card>
        )}
        {step === 3 && (
          <Card>
            <Card.Title title="Authority level" />
            <Card.Content>
              <Text variant="bodyMedium">What can your agent do automatically?</Text>
              <SegmentedButtons value={authorityLevel}
                onValueChange={v => setAuthorityLevel(v as typeof authorityLevel)}
                buttons={[
                  { value: 'suggest', label: 'Suggest only' },
                  { value: 'semi-auto', label: 'Semi-auto' },
                  { value: 'auto', label: 'Full auto' },
                ]} />
            </Card.Content>
            <Card.Actions>
              <Button onPress={() => setStep(2)}>Back</Button>
              <Button mode="contained" loading={isLoading} onPress={handleFinish}>
                Hire Agent
              </Button>
            </Card.Actions>
          </Card>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, gap: 16 },
  chip: { marginBottom: 8 },
});
```

**Step 2: Add agent routes to app layout**

Add to `app/_layout.tsx`:
```typescript
<Stack.Screen name="agent/index" options={{ headerShown: false }} />
<Stack.Screen name="agent/dashboard" options={{ title: 'Agent Dashboard' }} />
<Stack.Screen name="agent/inbox" options={{ title: 'Work Inbox' }} />
<Stack.Screen name="agent/brief" options={{ title: 'Daily Brief' }} />
```

**Step 3: Commit**

```bash
git add app/agent/
git commit -m "feat(agent): add agent setup wizard screen (Phase 1)"
```

---

### Task 4: Work Inbox Screen

**Files:**
- Create: `app/agent/inbox.tsx`
- Create: `app/agent/dashboard.tsx`

**Step 1: Write Work Inbox**

```typescript
// app/agent/inbox.tsx
// Lists agent_tasks for user, approve/reject each one
// Uses useAgentTasksStore
```

**Step 2: Write Dashboard** (links to inbox, brief, signature lab, campaign console)

**Step 3: Commit**

```bash
git add app/agent/inbox.tsx app/agent/dashboard.tsx
git commit -m "feat(agent): add work inbox and dashboard screens"
```

---

### Task 5: Daily Brief Generator (Deterministic, No LLM)

**Files:**
- Create: `lib/agent/daily-brief.ts` (pure function: takes analytics data → returns brief bullets)
- Create: `app/agent/brief.tsx`

**Step 1: Write brief generator**

```typescript
// lib/agent/daily-brief.ts
export interface BriefBullet {
  type: 'win' | 'loss' | 'change' | 'action' | 'experiment';
  text: string;
  metric?: string;
  delta?: number;
}

export interface DailyBrief {
  generatedAt: string;
  bullets: BriefBullet[]; // max 5
  topSignatureVariant: string | null;
  recommendedAction: string | null;
}

export function generateDailyBrief(data: {
  clicksLast24h: number;
  clicksPrev24h: number;
  topVariantName: string | null;
  openRate: number | null;
  pendingTasks: number;
}): DailyBrief {
  const bullets: BriefBullet[] = [];
  const delta = data.clicksLast24h - data.clicksPrev24h;

  if (delta > 0) {
    bullets.push({ type: 'win', text: `Signature clicks up ${delta} vs yesterday`, metric: 'clicks', delta });
  } else if (delta < 0) {
    bullets.push({ type: 'loss', text: `Signature clicks down ${Math.abs(delta)} vs yesterday`, metric: 'clicks', delta });
  }

  if (data.topVariantName) {
    bullets.push({ type: 'change', text: `Top performing variant: ${data.topVariantName}` });
  }

  if (data.pendingTasks > 0) {
    bullets.push({ type: 'action', text: `${data.pendingTasks} tasks waiting for your approval` });
  }

  if (bullets.length < 3) {
    bullets.push({ type: 'action', text: 'Create a new signature variant to A/B test your CTA' });
  }

  return {
    generatedAt: new Date().toISOString(),
    bullets: bullets.slice(0, 5),
    topSignatureVariant: data.topVariantName,
    recommendedAction: bullets.find(b => b.type === 'action')?.text ?? null,
  };
}
```

**Step 2: Write test for brief generator**

```typescript
// __tests__/agent/daily-brief.test.ts
import { generateDailyBrief } from '../../lib/agent/daily-brief';

test('generates win bullet when clicks up', () => {
  const brief = generateDailyBrief({ clicksLast24h: 10, clicksPrev24h: 5, topVariantName: 'Outbound v2', openRate: null, pendingTasks: 0 });
  expect(brief.bullets[0].type).toBe('win');
  expect(brief.bullets[0].delta).toBe(5);
});

test('generates loss bullet when clicks down', () => {
  const brief = generateDailyBrief({ clicksLast24h: 3, clicksPrev24h: 10, topVariantName: null, openRate: null, pendingTasks: 0 });
  expect(brief.bullets[0].type).toBe('loss');
});

test('max 5 bullets', () => {
  const brief = generateDailyBrief({ clicksLast24h: 10, clicksPrev24h: 5, topVariantName: 'v1', openRate: 0.3, pendingTasks: 3 });
  expect(brief.bullets.length).toBeLessThanOrEqual(5);
});
```

**Step 3: Run tests**

```bash
npx jest __tests__/agent/daily-brief.test.ts -v
```

Expected: PASS (3 tests)

**Step 4: Commit**

```bash
git add lib/agent/ __tests__/agent/ app/agent/brief.tsx
git commit -m "feat(agent): add deterministic daily brief generator with tests"
```

---

### Task 6: Signature Variants + Link Tracking

**Files:**
- Create: `app/agent/signature-lab.tsx`
- Modify: `workers/src/index.ts` (add `/s/:slug` redirect + click log endpoint)

**Step 1: Write Signature Lab screen**

Lists existing signature_variants, shows click counts, allows creating new variant with CTA.

**Step 2: Enhance Cloudflare Worker for tracking**

```typescript
// In workers/src/index.ts, add:
// GET /s/:slug — redirect to destination and log click
router.get('/s/:slug', async (req, env) => {
  const slug = req.params.slug;
  const { data: variant } = await supabaseServiceClient(env)
    .from('signature_variants')
    .select('cta_destination_url, id')
    .eq('tracking_slug', slug)
    .maybeSingle();

  if (!variant) return new Response('Not found', { status: 404 });

  // Log click (fire and forget)
  supabaseServiceClient(env).from('signature_clicks').insert({
    variant_id: variant.id,
    tracking_slug: slug,
    referrer: req.headers.get('referer'),
    device_type: req.headers.get('user-agent')?.includes('Mobile') ? 'mobile' : 'desktop',
  }).then(() => {});

  return Response.redirect(variant.cta_destination_url, 302);
});
```

**Step 3: Commit**

```bash
git add app/agent/signature-lab.tsx workers/src/index.ts
git commit -m "feat(agent): add signature lab screen and click tracking worker endpoint"
```

---

## Phase 2 — LLM-Enabled CampaignOps (Planned)

### Planned tasks (implement after Phase 1 exit criteria met):

1. **Agent Orchestrator Edge Function** — `supabase/functions/agent-orchestrator/index.ts`
   - Runs on cron: daily brief generation, anomaly detection
   - Calls Claude API with analytics context → structured tasks

2. **Campaign Builder UI** — `app/agent/campaigns.tsx`
   - Create campaign (email first), audience definition, schedule

3. **Approval Workflow** — agent tasks with approve/reject → if auto-allowed, executes

4. **Prompt Library** — `lib/agent/prompts/` (brief, hypothesis, campaign generation)

5. **Tool Calling** — agent reads analytics, proposes signature variants, creates campaign draft

---

## Phase 3 — A/B Testing Engine (Planned)

1. Variant assignment (consistent bucketing per user_id)
2. Statistical evaluation (z-score, min sample size guard)
3. Rollout rules (ramp % traffic, auto-promote winner)
4. Weekly experiment evaluation report

---

## Phase 4 — Provider Integrations (Planned)

1. Mailchimp/SendGrid via existing campaign service
2. Social posting (X/LinkedIn API)
3. Polished onboarding templates
4. Demo-ready: connect → generate → run → measure

---

## Skills Needed (for implementation reference)

| Difficulty | Skill | Used in |
|---|---|---|
| Expo Router dynamic routes | `expo-router-typed-routes` | Task 3, navigation |
| Supabase migration + codegen | `supabase-migration-pattern` | Task 1 |
| Zustand store standard pattern | `zustand-store-pattern` | Task 2 |
| Jest Supabase mock factory | `jest-supabase-mock-factory` | All tests |
| iOS simulator runtime | `ios-simulator-runtime` | Dev setup |
| Deno edge function shared logic | `deno-shared-logic-pattern` | Phase 2 |
