# Infrastructure-First Deployment Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Deploy all infrastructure layers so every feature in Email Siggy works end-to-end.

**Architecture:** Supabase (PostgreSQL + Edge Functions) serves as the backend. Cloudflare Workers handle analytics tracking and dynamic block rendering. RevenueCat manages subscriptions. The app (Expo/React Native) connects to all three via environment variables.

**Tech Stack:** Supabase CLI, Wrangler CLI, Expo, RevenueCat, PostgreSQL

---

### Task 1: Verify Supabase Project Is Reachable

**Files:**
- Read: `.env`
- Read: `supabase/config.toml`

**Step 1: Check if the Supabase project responds**

Run:
```bash
curl -s -o /dev/null -w "%{http_code}" https://lhxabbyuwqdmpclboynv.supabase.co/rest/v1/ -H "apikey: $(grep EXPO_PUBLIC_SUPABASE_ANON_KEY .env | cut -d'=' -f2)"
```
Expected: `200` (project is live) or `0`/timeout (project is paused/dead)

**Step 2: If paused, unpause via Supabase dashboard**

If the curl returns anything other than 200:
1. Go to https://supabase.com/dashboard
2. Find project `lhxabbyuwqdmpclboynv`
3. Click "Restore" if paused
4. Wait for project to come online (~30 seconds)

**Step 3: Re-verify after unpause**

Run the same curl command from Step 1.
Expected: `200`

**Step 4: Commit** — No changes needed, skip.

---

### Task 2: Link Supabase CLI to Remote Project

**Files:**
- Read: `supabase/config.toml`

**Step 1: Check if Supabase CLI is installed**

Run:
```bash
supabase --version
```
Expected: Version number (e.g., `1.x.x`). If not installed: `brew install supabase/tap/supabase`

**Step 2: Login to Supabase CLI**

Run:
```bash
supabase login
```
Expected: Opens browser for auth, returns "Token saved"

**Step 3: Link the project**

Run:
```bash
cd /Users/spencerpro/Desktop/email-signature-generator-analytics-too-ios && supabase link --project-ref lhxabbyuwqdmpclboynv
```
Expected: "Linked to project lhxabbyuwqdmpclboynv" — it will prompt for the database password.

**Step 4: Commit** — No changes needed, skip.

---

### Task 3: Push All Migrations to Remote Database

**Files:**
- Read: `supabase/migrations/` (28 files)

**Step 1: Push migrations**

Run:
```bash
supabase db push
```
Expected: All 28 migrations applied in order. Output shows each migration name with "Applied".

If any migration fails, read the error — it likely means a table already exists or a dependency is missing. Fix the specific migration and re-run.

**Step 2: Verify tables exist**

Run:
```bash
supabase db execute --sql "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename;"
```
Expected: Should see tables including: `signatures`, `profiles`, `templates`, `banners`, `campaigns`, `automation_rules`, `organizations`, `org_members`, `dynamic_blocks`, `analytics_events`, `signature_clicks`, `signature_versions`, `enrichment_cache`, `integrations`, `notifications`, `agent_campaigns`, `agent_profiles`, `agent_runs`, `agent_tasks`, `agent_memories`, `campaign_variants`, `experiment_results`, `signature_variants`, `tracked_links`, `crm_events_queue`, `daily_signature_stats`

**Step 3: Verify the handle_new_user trigger exists**

Run:
```bash
supabase db execute --sql "SELECT trigger_name FROM information_schema.triggers WHERE event_object_table = 'users' AND trigger_schema = 'auth';"
```
Expected: Shows `on_auth_user_created`

**Step 4: Verify seed data loaded**

Run:
```bash
supabase db execute --sql "SELECT name FROM templates ORDER BY sort_order;"
```
Expected: 5 rows — Minimal Pro, Bold Executive, Creative Studio, Real Estate Agent, Legal Counsel

If no rows, run seed manually:
```bash
supabase db execute --sql "$(cat supabase/seed.sql)"
```

**Step 5: Commit** — No changes needed, skip.

---

### Task 4: Test Auth Flow (Sign Up + Sign In)

**Files:**
- Read: `app/(auth)/login.tsx`
- Read: `app/(auth)/signup.tsx`

**Step 1: Start the Expo dev server**

Run:
```bash
npx expo start --ios
```
Expected: Simulator opens, app loads, shows login screen.

**Step 2: Test sign up**

In the simulator:
1. Tap "Sign Up" link
2. Enter: Name = "Test User", Email = a real email you can check, Password = "Test1234!"
3. Tap "Create Account"

Expected: Either success message ("Check your inbox") or direct login (if confirmations are disabled on the remote project).

**Step 3: Test sign in**

1. Go back to login screen
2. Enter the email and password from Step 2
3. Tap "Sign In"

Expected: Spinner shows briefly, then redirects to signatures tab. No infinite loading.

**Step 4: If sign-in still spins forever, debug**

Run:
```bash
supabase db execute --sql "SELECT id, email, created_at FROM auth.users ORDER BY created_at DESC LIMIT 5;"
```
This tells us if the user was actually created. If no user exists, the signup didn't reach Supabase — check network/URL.

**Step 5: Commit** — No changes needed, skip.

---

### Task 5: Set Supabase Edge Function Secrets

**Files:**
- Reference: `.env.example`

**Step 1: Set the service role key**

Get the service role key from the Supabase dashboard (Settings → API → service_role key).

Run:
```bash
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here
```

**Step 2: Set the AI API key**

Run:
```bash
supabase secrets set ANTHROPIC_API_KEY=your_anthropic_key_here
```

**Step 3: Set the email delivery key**

Run:
```bash
supabase secrets set RESEND_API_KEY=your_resend_key_here
```

**Step 4: Set worker integration secrets**

Run:
```bash
supabase secrets set WORKER_BASE_URL=https://email-siggy.spencer-1d4.workers.dev
supabase secrets set UPLOAD_SECRET=your_shared_upload_secret_here
supabase secrets set CRON_SECRET=your_cron_secret_here
```

**Step 5: Verify secrets are set**

Run:
```bash
supabase secrets list
```
Expected: Shows all 6 secrets listed (values are hidden).

**Step 6: Commit** — No changes needed, skip.

---

### Task 6: Fix compute-daily-agg Commented-Out Upsert

**Files:**
- Modify: `supabase/functions/compute-daily-agg/index.ts:68-77`

**Step 1: Write the failing test**

No test needed — this is uncommenting existing code. But verify the table exists first:

Run:
```bash
supabase db execute --sql "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'daily_signature_stats' ORDER BY ordinal_position;"
```
Expected: Shows columns `day`, `signature_id`, `total_clicks` (and possibly `id`, `created_at`).

If the table doesn't exist, create it:
```bash
supabase db execute --sql "
CREATE TABLE IF NOT EXISTS daily_signature_stats (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  day date NOT NULL,
  signature_id uuid NOT NULL,
  total_clicks integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  UNIQUE(day, signature_id)
);
ALTER TABLE daily_signature_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY \"Users can read own stats\" ON daily_signature_stats FOR SELECT USING (
  signature_id IN (SELECT id FROM signatures WHERE user_id = auth.uid())
);
"
```

**Step 2: Uncomment the upsert**

In `supabase/functions/compute-daily-agg/index.ts`, replace lines 68-77:

```typescript
/*
// Example of what the upsert would look like:
const { error: upsertError } = await supabase
  .from('daily_signature_stats')
  .upsert(upsertData, { onConflict: 'day, signature_id' });

if (upsertError) {
  throw upsertError;
}
*/
```

With:

```typescript
const { error: upsertError } = await supabase
  .from('daily_signature_stats')
  .upsert(upsertData, { onConflict: 'day, signature_id' });

if (upsertError) {
  throw upsertError;
}
```

**Step 3: Verify the fix looks correct**

Read the file and confirm lines 68-74 are now the uncommented upsert with no block comment wrapper.

**Step 4: Commit**

```bash
git add supabase/functions/compute-daily-agg/index.ts
git commit -m "fix(analytics): uncomment daily aggregation upsert

The upsert to daily_signature_stats was commented out, preventing
daily analytics from persisting. Uncommented to enable the write path."
```

---

### Task 7: Deploy All Edge Functions

**Files:**
- Read: `supabase/functions/` (21 functions)

**Step 1: Deploy all functions at once**

Run:
```bash
supabase functions deploy
```
Expected: Each function deploys. Output shows 21 function names with "Deployed".

If any function fails, deploy it individually to see the error:
```bash
supabase functions deploy <function-name>
```

**Step 2: Verify a key function responds**

Run:
```bash
curl -s -X POST https://lhxabbyuwqdmpclboynv.supabase.co/functions/v1/list-signatures \
  -H "Authorization: Bearer $(grep EXPO_PUBLIC_SUPABASE_ANON_KEY .env | cut -d'=' -f2)" \
  -H "Content-Type: application/json"
```
Expected: Returns JSON (either signatures array or auth error — both mean the function is deployed and running).

**Step 3: Commit** — No code changes, skip.

---

### Task 8: Create Migration for daily_signature_stats (if needed)

**Files:**
- Create: `supabase/migrations/20260317000001_create_daily_signature_stats.sql`

**Step 1: Check if the table already exists from a previous migration**

Run:
```bash
grep -r "daily_signature_stats" supabase/migrations/
```
Expected: If it shows results, the table already exists and this task can be skipped.

**Step 2: If table doesn't exist, create the migration file**

Create `supabase/migrations/20260317000001_create_daily_signature_stats.sql`:

```sql
-- Create daily_signature_stats table for compute-daily-agg function
CREATE TABLE IF NOT EXISTS daily_signature_stats (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  day date NOT NULL,
  signature_id uuid NOT NULL REFERENCES signatures(id) ON DELETE CASCADE,
  total_clicks integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  UNIQUE(day, signature_id)
);

ALTER TABLE daily_signature_stats ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own daily stats"
  ON daily_signature_stats FOR SELECT
  USING (signature_id IN (SELECT id FROM signatures WHERE user_id = auth.uid()));
```

**Step 3: Push the migration**

Run:
```bash
supabase db push
```
Expected: Migration applied successfully.

**Step 4: Commit**

```bash
git add supabase/migrations/20260317000001_create_daily_signature_stats.sql
git commit -m "feat(analytics): add daily_signature_stats table

Required by compute-daily-agg edge function to persist daily click
aggregations per signature."
```

---

### Task 9: Deploy Cloudflare Workers

**Files:**
- Read: `workers/wrangler.toml`
- Read: `workers/package.json`

**Step 1: Install worker dependencies**

Run:
```bash
cd /Users/spencerpro/Desktop/email-signature-generator-analytics-too-ios/workers && npm install
```
Expected: Dependencies installed (satori, resvg-wasm, qrcode-generator).

**Step 2: Set the Supabase service key secret**

Get the service role key from the Supabase dashboard (same one used in Task 5).

Run:
```bash
cd /Users/spencerpro/Desktop/email-signature-generator-analytics-too-ios/workers && wrangler secret put SUPABASE_SERVICE_KEY
```
Expected: Prompts for the value, then "Success! Uploaded secret SUPABASE_SERVICE_KEY".

**Step 3: Verify R2 bucket exists**

Run:
```bash
cd /Users/spencerpro/Desktop/email-signature-generator-analytics-too-ios/workers && wrangler r2 bucket list
```
Expected: Shows `email-siggy-assets` in the list. If not:
```bash
wrangler r2 bucket create email-siggy-assets
```

**Step 4: Deploy the worker**

Run:
```bash
cd /Users/spencerpro/Desktop/email-signature-generator-analytics-too-ios/workers && wrangler deploy
```
Expected: "Published email-siggy" with the worker URL.

**Step 5: Verify health endpoint**

Run:
```bash
curl -s https://email-siggy.spencer-1d4.workers.dev/health
```
Expected: `{"status":"ok"}` or similar 200 response.

**Step 6: Commit** — No code changes, skip.

---

### Task 10: Configure RevenueCat (or Skip for Now)

**Files:**
- Modify: `.env`

**Step 1: Decide if RevenueCat is ready**

If you have a RevenueCat project with an Apple API key configured:

Edit `.env` and set:
```
EXPO_PUBLIC_REVENUECAT_API_KEY=appl_your_revenuecat_key_here
```

If not ready, skip this task. The app defaults to free tier from the Supabase `profiles.plan` column.

**Step 2: Verify paywall loads (if key set)**

Open the app, navigate to Settings → Subscription, verify the paywall screen loads offerings.

**Step 3: Commit (if changed)**

```bash
git add .env
git commit -m "feat(monetization): add RevenueCat API key"
```

---

### Task 11: End-to-End Test — Signature Creation Flow

**Files:** None (manual testing)

**Step 1: Open the app and sign in**

Expected: Lands on signatures tab. Empty list with "Start blank" and "Generate with AI" buttons.

**Step 2: Create a signature**

1. Tap "Start blank"
2. In the editor, tap "Add Block"
3. Add a "Contact" block — fill in name, title, email, phone
4. Add a "Social" block — add a LinkedIn URL
5. Tap "Save"

Expected: Signature saves. Back on signatures list, the new signature appears.

**Step 3: Preview the signature**

Tap the signature in the list.
Expected: Shows HTML preview with the contact info and social links rendered.

**Step 4: Note any errors for fixing**

If anything fails, note the exact error message and which step failed.

---

### Task 12: End-to-End Test — Templates

**Step 1: Navigate to templates**

Expected: 5 templates load (from seed data).

**Step 2: Apply a template**

Tap "Minimal Pro" → tap "Use Template".
Expected: Creates a new signature pre-populated with the template's blocks, opens in editor.

**Step 3: Note any errors for fixing**

---

### Task 13: End-to-End Test — Send Test Email

**Step 1: From a signature, tap "Install Signature"**

**Step 2: Tap "Send Test Email"**

Enter your email address.

Expected: Email arrives in your inbox with the signature HTML rendered.

Note: This requires the `RESEND_API_KEY` to be set (Task 5). If not set, this will fail — that's expected and can be revisited.

---

### Task 14: End-to-End Test — Analytics Dashboard

**Step 1: Navigate to Analytics tab**

Expected: Dashboard loads. May show zeros if no events exist yet.

**Step 2: If test email was sent and opened, check for events**

Expected: Opens counter should increment after opening the test email (tracked by pixel worker).

**Step 3: Tap "Generate Insights"**

Expected: AI insights generate (requires `ANTHROPIC_API_KEY` set). Shows insight cards.

Note: If no events exist yet, insights may say "not enough data" — that's correct.

---

### Task 15: End-to-End Test — Banner Creation

**Step 1: Navigate to Banners tab**

**Step 2: Create a new banner**

Enter a prompt like "Professional blue gradient banner for tech startup".
Expected: AI generates a banner image (requires `ANTHROPIC_API_KEY` + worker upload).

**Step 3: Assign banner to a signature**

Expected: Banner appears in signature preview.

---

### Task 16: End-to-End Test — Dynamic Blocks

**Step 1: Navigate to Dynamic Blocks**

**Step 2: Create a QR code block**

Enter a URL (e.g., your website).
Expected: QR code renders via Cloudflare worker.

**Step 3: Assign to a signature**

Expected: QR code appears in signature preview.

---

### Task 17: End-to-End Test — Campaigns & Automations

**Step 1: Create a campaign**

Navigate to Campaigns → New → fill in name, select a signature, set schedule.
Expected: Campaign created and appears in list.

**Step 2: Enable an automation rule**

Navigate to Automations → enable "Low CTR Alert".
Expected: Rule toggles on. Last triggered shows "Never".

**Step 3: Trigger automation evaluation**

Tap "Evaluate Rules" button.
Expected: Rules evaluate without error. If no data triggers the rule, it completes silently.

---

### Task 18: End-to-End Test — Organization & Settings

**Step 1: Navigate to Organization**

Expected: Shows org screen (may be empty if no org created).

**Step 2: Navigate to Settings**

Expected: Shows email, notification toggles, sign out button.

**Step 3: Toggle a preference and save**

Expected: Success banner shows. Preference persists after page reload.

**Step 4: Sign out and sign back in**

Expected: Returns to login screen. Sign in works. Previous data persists.

---

### Task 19: Set Up Cron Jobs

**Files:**
- Reference: `supabase/config.toml`

**Step 1: Enable pg_cron extension**

Run:
```bash
supabase db execute --sql "CREATE EXTENSION IF NOT EXISTS pg_cron;"
```

**Step 2: Schedule the cron jobs**

Run:
```bash
supabase db execute --sql "
-- Nightly: compute daily aggregations
SELECT cron.schedule('compute-daily-agg', '0 2 * * *',
  \$\$SELECT net.http_post(
    url := current_setting('app.settings.supabase_url') || '/functions/v1/compute-daily-agg',
    headers := jsonb_build_object('Authorization', 'Bearer ' || current_setting('app.settings.cron_secret')),
    body := '{}'::jsonb
  );\$\$
);

-- Daily at 8am: agent daily brief
SELECT cron.schedule('agent-daily-brief', '0 8 * * *',
  \$\$SELECT net.http_post(
    url := current_setting('app.settings.supabase_url') || '/functions/v1/agent-daily-brief',
    headers := jsonb_build_object('Authorization', 'Bearer ' || current_setting('app.settings.cron_secret')),
    body := '{}'::jsonb
  );\$\$
);

-- Hourly: execute campaigns
SELECT cron.schedule('execute-campaigns', '0 * * * *',
  \$\$SELECT net.http_post(
    url := current_setting('app.settings.supabase_url') || '/functions/v1/execute-campaigns',
    headers := jsonb_build_object('Authorization', 'Bearer ' || current_setting('app.settings.cron_secret')),
    body := '{}'::jsonb
  );\$\$
);

-- Daily at 6am: evaluate automations
SELECT cron.schedule('evaluate-automations', '0 6 * * *',
  \$\$SELECT net.http_post(
    url := current_setting('app.settings.supabase_url') || '/functions/v1/evaluate-automations',
    headers := jsonb_build_object('Authorization', 'Bearer ' || current_setting('app.settings.cron_secret')),
    body := '{}'::jsonb
  );\$\$
);

-- Friday at 9am: weekly digest
SELECT cron.schedule('weekly-digest', '0 9 * * 5',
  \$\$SELECT net.http_post(
    url := current_setting('app.settings.supabase_url') || '/functions/v1/weekly-digest',
    headers := jsonb_build_object('Authorization', 'Bearer ' || current_setting('app.settings.cron_secret')),
    body := '{}'::jsonb
  );\$\$
);
"
```

Note: The exact cron setup depends on whether `pg_cron` and `pg_net` are available on your Supabase plan. If not available, cron jobs can be set up via the Supabase dashboard under Database → Extensions → pg_cron, or via an external scheduler (GitHub Actions, Railway cron, etc.).

**Step 3: Verify cron jobs are scheduled**

Run:
```bash
supabase db execute --sql "SELECT jobname, schedule, active FROM cron.job ORDER BY jobname;"
```
Expected: 5 jobs listed, all active.

**Step 4: Commit** — No code changes, skip.

---

### Task 20: Final Verification & Cleanup

**Step 1: Run the test suite to make sure nothing broke**

Run:
```bash
cd /Users/spencerpro/Desktop/email-signature-generator-analytics-too-ios && npm test
```
Expected: All 1544 tests pass.

**Step 2: Verify no secrets are committed**

Run:
```bash
npm run security:secrets
```
Expected: No secrets detected in committed files.

**Step 3: Commit the compute-daily-agg fix if not already committed**

Run:
```bash
git status
```
Check for uncommitted changes and commit any remaining fixes.

**Step 4: Create a summary of what's working**

After all tests pass and all flows verified, document the status:
- Auth: Working / Not working
- Signatures: Working / Not working
- Templates: Working / Not working
- Banners: Working / Not working
- Analytics: Working / Not working
- Dynamic Blocks: Working / Not working
- Campaigns: Working / Not working
- Automations: Working / Not working
- Organization: Working / Not working
- Integrations: Working / Not working (requires CRM OAuth keys)
- Paywall: Working / Skipped (requires RevenueCat key)
- Cron Jobs: Scheduled / Not available
