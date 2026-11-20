#!/usr/bin/env node

import { readFile } from 'node:fs/promises';

const projectRef = process.env.SUPABASE_PROJECT_REF;
const accessToken = process.env.SUPABASE_ACCESS_TOKEN;
const fixturePath = process.env.SUPABASE_LEDGER_CHECK_FIXTURE;

const LEDGER_QUERY = `
select
  (select count(*)::int from supabase_migrations.schema_migrations) as migration_count,
  (
    select count(*)::int
    from information_schema.tables
    where table_schema = 'public'
      and table_type = 'BASE TABLE'
  ) as public_table_count;
`;

function toSummaryRow(payload) {
  if (
    !Array.isArray(payload) ||
    payload.length === 0 ||
    typeof payload[0] !== 'object' ||
    payload[0] === null
  ) {
    throw new Error('Unexpected response from Supabase migration ledger check.');
  }

  const row = payload[0];
  const migrationCount = Number(row.migration_count);
  const publicTableCount = Number(row.public_table_count);

  if (!Number.isFinite(migrationCount) || !Number.isFinite(publicTableCount)) {
    throw new Error('Unexpected response from Supabase migration ledger check.');
  }

  return { migrationCount, publicTableCount };
}

async function loadPayload() {
  if (fixturePath) {
    return JSON.parse(await readFile(fixturePath, 'utf8'));
  }

  if (!projectRef) {
    throw new Error('SUPABASE_PROJECT_REF is required.');
  }

  if (!accessToken) {
    throw new Error('SUPABASE_ACCESS_TOKEN is required.');
  }

  const response = await fetch(
    `https://api.supabase.com/v1/projects/${projectRef}/database/query`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: LEDGER_QUERY,
        read_only: true,
      }),
    }
  );

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Supabase migration ledger check failed (${response.status}): ${body}`);
  }

  return response.json();
}

async function main() {
  const payload = await loadPayload();
  const { migrationCount, publicTableCount } = toSummaryRow(payload);

  if (migrationCount === 0) {
    throw new Error(
      `Remote migration ledger is empty while public schema contains ${publicTableCount} tables. Stop before running supabase db push.`
    );
  }

  console.log(
    `Supabase migration ledger check passed: ${migrationCount} applied migration version(s), ${publicTableCount} public table(s).`
  );
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exit(1);
});
