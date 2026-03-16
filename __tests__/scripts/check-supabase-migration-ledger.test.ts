import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const repoRoot = path.resolve(__dirname, '..', '..');
const scriptPath = path.join(repoRoot, 'scripts', 'check-supabase-migration-ledger.mjs');

describe('check-supabase-migration-ledger.mjs', () => {
  let fixtureRoot: string;

  beforeEach(() => {
    fixtureRoot = mkdtempSync(path.join(tmpdir(), 'supabase-ledger-check-'));
  });

  afterEach(() => {
    rmSync(fixtureRoot, { force: true, recursive: true });
  });

  const writeFixture = (name: string, payload: unknown) => {
    const fixturePath = path.join(fixtureRoot, name);
    writeFileSync(fixturePath, JSON.stringify(payload), 'utf8');
    return fixturePath;
  };

  it('fails when the remote migration ledger is empty but the public schema is populated', () => {
    const fixturePath = writeFixture('empty-ledger.json', [
      { migration_count: 0, public_table_count: 7 },
    ]);

    expect(() => {
      execFileSync('node', [scriptPath], {
        cwd: repoRoot,
        env: {
          ...process.env,
          SUPABASE_LEDGER_CHECK_FIXTURE: fixturePath,
        },
        stdio: 'pipe',
      });
    }).toThrow(/migration ledger is empty/i);
  });

  it('passes when the remote migration ledger contains applied versions', () => {
    const fixturePath = writeFixture('healthy-ledger.json', [
      { migration_count: 24, public_table_count: 7 },
    ]);

    expect(() => {
      execFileSync('node', [scriptPath], {
        cwd: repoRoot,
        env: {
          ...process.env,
          SUPABASE_LEDGER_CHECK_FIXTURE: fixturePath,
        },
        stdio: 'pipe',
      });
    }).not.toThrow();
  });

  it('fails when the response payload does not include a ledger summary row', () => {
    const fixturePath = writeFixture('bad-payload.json', []);

    expect(() => {
      execFileSync('node', [scriptPath], {
        cwd: repoRoot,
        env: {
          ...process.env,
          SUPABASE_LEDGER_CHECK_FIXTURE: fixturePath,
        },
        stdio: 'pipe',
      });
    }).toThrow(/unexpected response/i);
  });
});
