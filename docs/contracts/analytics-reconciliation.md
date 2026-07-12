# Analytics Reconciliation Contract

## Source Of Truth

Raw tracking events are the source of truth. `daily_signature_stats` is the dashboard read model.

Runtime flow:

1. Worker routes record raw events into the first available event table in this order:
   `analytics_events`, `signature_analytics_events`, `signature_events`.
2. `compute-daily-agg` reads raw events by `occurred_at`, `created_at`, or `inserted_at`.
3. The function groups events by `day` and `signature_id`, then upserts one
   `daily_signature_stats` row per day/signature.
4. The mobile analytics store invokes `compute-daily-agg` before loading the dashboard and reads
   `daily_signature_stats` for totals, trend data, link rankings, banner performance, device,
   client, and geo breakdowns.
5. If the aggregate function or table is unavailable, the store falls back to raw event rows and
   marks `summary.reconciliation.source = "raw_events"`.

## Invocation Scope

`compute-daily-agg` has two valid invocation modes:

- App-authenticated calls require an `Authorization` header and aggregate only signatures visible
  to that user through `signatures` RLS.
- Cron calls may aggregate all signatures only when `x-compute-daily-agg-secret` matches
  `COMPUTE_DAILY_AGG_SECRET`.

The Edge Function writes with the Supabase service-role key. The app never receives that key and
reads `daily_signature_stats` through RLS.

## Deduplication

Opens and clicks count every matching raw event.

Unique opens and unique clicks dedupe within each day/signature using the first available key:

- `recipient_hash`
- `visitor_hash`
- `viewer_hash`
- `session_id`
- `anonymous_id`
- `ip_hash`
- `id`

If no stable key exists, the event is treated as unique. Worker routes should always provide a
privacy-safe recipient or visitor hash so unique counts remain reconcilable.

## Dashboard Read Model

`daily_signature_stats` must provide:

- `day`
- `signature_id`
- `user_id`
- `org_id`
- `opens`
- `unique_opens`
- `clicks`
- `unique_clicks`
- `banner_impressions`
- `dynamic_impressions`
- `top_links`
- `device_breakdown`
- `email_client_breakdown`
- `geo_breakdown`
- `banner_performance`
- `raw_event_count`
- `recomputed_at`

## Current Reconciliation Status

This pass wires the dashboard to the aggregate path and keeps raw-event fallback for degraded
operation. Remaining hardening work:

- Confirm the production worker event table name and timestamp column.
- Confirm every worker route emits `signature_id`, event type, timestamp, and a stable privacy-safe
  unique key.
- Add a scheduled invocation after project URL/secret storage is configured in Supabase Vault or
  deployment secrets.
- Add a reconciliation test that compares `sum(daily_signature_stats.*)` with raw event counts for
  a fixed seeded date range.
