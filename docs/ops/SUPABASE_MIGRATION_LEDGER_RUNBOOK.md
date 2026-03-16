# Supabase Migration Ledger Runbook

This runbook exists because the linked production project `lhxabbyuwqdmpclboynv` drifted into a state where:

- live schema objects exist,
- the app is serving traffic,
- but `supabase_migrations.schema_migrations` can be empty or unreliable enough that `supabase db push --dry-run` attempts to replay the full migration history.

That state is deployment-dangerous. Do not run a blind `supabase db push` when this runbook says otherwise.

## Current Known Findings

- The production project required a direct Management API `/database/query` repair for the `org_members` recursive RLS failure instead of a normal migration push.
- The live schema is missing `public.org_invitations`, even though newer local migrations referenced it.
- The current migration history does not actually create `public.org_invitations` anywhere; the table reference is a repo inconsistency, not just a remote-environment anomaly.
- The recursion-fix migrations have been updated to guard the `org_invitations` block with `to_regclass('public.org_invitations') IS NOT NULL`.
- The canonical repo-side invite model is now explicit: `public.org_members` is both the membership ledger and the pending-invite ledger.
- Migration `20260316143000_formalize_org_membership_invites.sql` has been applied remotely and marked in the ledger. It closes the self-join hole in `members_insert` and moves organization-owner bootstrap into a `SECURITY DEFINER` trigger instead of a `user_id = auth.uid()` fallback.
- Migration `20260304000004_banner_copy.sql` and the plan-limit migrations `20260307000001` / `20260307000002` are now applied remotely and marked in the ledger.
- The experimentation schema is now applied remotely: `20260303000002_signature_variants`, `20260303000003_link_tracking`, `20260303000005_ab_testing`.
- The agent schema is now applied remotely: `20260303000001_agent_core`, `20260303000004_campaignops_phase2`, `20260304000001_agent_runs_llm_brief`.
- The CRM queue schema is now applied remotely: `20260304000003_crm_events_queue`.
- The older `20260303100000_fix_org_members_rls.sql` migration has been intentionally marked applied in the ledger without execution because it is superseded by the newer live org-membership migrations.
- `generate-banner-copy` is now deployed on production, but banner-copy generation is still blocked at runtime because the project has no `ANTHROPIC_API_KEY` secret.
- `resolve-ab-winner`, `sync-crm-events`, and `execute-campaigns` are now deployed as edge functions on production.
- `execute-campaigns` now accepts exact service-role bearer or dedicated `CRON_SECRET` bearer. Production cron is scheduled against the narrower `CRON_SECRET` path instead of the full service-role key.
- `weekly-digest` is dual-mode: user bearer for ad hoc single-user delivery, plus exact service-role or `CRON_SECRET` bearer for batch delivery. It now computes its summary from last-7-day `analytics_events` instead of lifetime counter columns.
- Production now has `pg_net` and `pg_cron` installed, and the two cron jobs are registered directly in `cron.job`:
  - `execute-campaigns-job` → `0 * * * *`
  - `weekly-digest-job` → `0 8 * * 1`
- The managed database rejected `alter database ... set app.settings.*` for custom parameters (`permission denied to set parameter "app.settings.supabase_url"`), so the live cron jobs were created through targeted Management API SQL using literal project URL + `CRON_SECRET`, then the migration ledger was repaired to match the live state.
- The Supabase CLI access token on this machine is stored in Keychain under `Supabase CLI` with a `go-keyring-base64:` wrapper. Decode it before using it as `SUPABASE_ACCESS_TOKEN`.

## Current Ledger Status

As of March 16, 2026, the remote ledger is no longer empty. The following versions are marked applied:

- `00000000000000` `initial_schema`
- `20260222000000` `create_signatures_table`
- `20260223000000` `create_enrichment_cache`
- `20260223100000` `seed_templates`
- `20260223200000` `create_signature_versions`
- `20260223210000` `add_analytics_cron`
- `20260223220000` `add_increment_click_rpc`
- `20260302000000` `add_dynamic_impression_event_type`
- `20260302100000` `add_increment_banner_impressions`
- `20260303000000` `add_ab_test_columns`
- `20260303200001` `fix_org_members_recursion`
- `20260304000002` `ensure_enrichment_cache`
- `20260304000004` `banner_copy`
- `20260316130500` `harden_org_scoped_rls`
- `20260316143000` `formalize_org_membership_invites`
- `20260307000001` `plan_limit_rls_signatures`
- `20260307000002` `plan_limit_rls_banners`
- `20260303000001` `agent_core`
- `20260303000002` `signature_variants`
- `20260303000003` `link_tracking`
- `20260303000004` `campaignops_phase2`
- `20260303000005` `ab_testing`
- `20260303100000` `fix_org_members_rls`
- `20260304000001` `agent_runs_llm_brief`
- `20260304000003` `crm_events_queue`

The guard script should now report:

- a non-zero migration ledger count
- `16` public tables on the linked production project

Current remote `public` table inventory on March 16, 2026:

- `analytics_events`
- `automation_rules`
- `banners`
- `campaigns`
- `departments`
- `dynamic_blocks`
- `enrichment_cache`
- `integrations`
- `notifications`
- `org_members`
- `organizations`
- `profiles`
- `signature_versions`
- `signatures`
- `templates`
- `tracked_links`

## Required Guard Before Remote Migration Pushes

Run:

```bash
node scripts/check-supabase-migration-ledger.mjs
```

Required env:

```bash
SUPABASE_ACCESS_TOKEN=<management_token>
SUPABASE_PROJECT_REF=lhxabbyuwqdmpclboynv
```

If using the locally linked CLI credential on this machine:

```bash
RAW="$(security find-generic-password -s 'Supabase CLI' -w 2>/dev/null)"
export SUPABASE_ACCESS_TOKEN="$(printf '%s' "$RAW" | sed 's/^go-keyring-base64://' | base64 -d)"
export SUPABASE_PROJECT_REF=lhxabbyuwqdmpclboynv
```

Expected safe result:

- the script reports a non-zero migration ledger count

Unsafe result:

- the script reports an empty migration ledger while public tables already exist
- in that case, stop before running `supabase db push`

The deploy workflow now enforces this guard in CI before the migration push step.

## Safe Inspection Sequence

1. Check the remote migration ledger:

```bash
curl -X POST "https://api.supabase.com/v1/projects/$SUPABASE_PROJECT_REF/database/query" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"query":"select version, coalesce(name, '''') as name from supabase_migrations.schema_migrations order by version","read_only":true}'
```

2. Check what the remote schema actually contains:

```bash
curl -X POST "https://api.supabase.com/v1/projects/$SUPABASE_PROJECT_REF/database/query" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"query":"select table_name from information_schema.tables where table_schema = ''public'' order by table_name","read_only":true}'
```

3. If the ledger is empty or clearly wrong, inspect the live functions/policies before changing anything:

```bash
curl -X POST "https://api.supabase.com/v1/projects/$SUPABASE_PROJECT_REF/database/query" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"query":"select tablename, policyname from pg_policies where schemaname = ''public'' order by tablename, policyname","read_only":true}'
```

## Repair Principles

- Prefer targeted Management API SQL for emergency production repairs when the migration ledger is broken.
- Use `supabase migration repair` only after proving which local versions are already represented in the remote schema.
- Never use `supabase db push` as a discovery mechanism.
- If a newer migration references tables that do not exist remotely, guard that block before applying it.

## Current Dry-Run Reality

After the March 16, 2026 repair, deploy, and direct cron-registration passes, the production ledger is aligned with all current safe local migrations.

The only remaining remote/runtime gaps are now outside the migration ledger:

- no `ANTHROPIC_API_KEY` secret in Supabase secrets

This means the migration ledger is now trustworthy enough to distinguish:

- versions already represented remotely and marked applied
- versions that still need actual deployment work

## Current Follow-Up Issue

- Linear: `DRA-274` — repair remote Supabase migration ledger parity before further schema deploys
