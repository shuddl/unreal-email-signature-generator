import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const repoRoot = path.resolve(__dirname, '..', '..');
const scriptPath = path.join(repoRoot, 'scripts', 'check-no-duplicate-suffix.sh');

const createFixtureFile = (
  root: string,
  relativePath: string,
  contents = 'export const value = 1;\n'
) => {
  const absolutePath = path.join(root, relativePath);
  mkdirSync(path.dirname(absolutePath), { recursive: true });
  writeFileSync(absolutePath, contents);
};

describe('check-no-duplicate-suffix.sh', () => {
  let fixtureRoot: string;

  beforeEach(() => {
    fixtureRoot = mkdtempSync(path.join(tmpdir(), 'duplicate-scan-'));
  });

  afterEach(() => {
    rmSync(fixtureRoot, { force: true, recursive: true });
  });

  it('fails when a scanned path contains a " 3" duplicate artifact', () => {
    createFixtureFile(fixtureRoot, 'components/ui/Button.tsx');
    createFixtureFile(fixtureRoot, 'components/ui/Button 3.tsx');

    expect(() => {
      execFileSync('bash', [scriptPath], {
        cwd: repoRoot,
        env: {
          ...process.env,
          DUPLICATE_SCAN_PATHS: path.join(fixtureRoot, 'components'),
        },
        stdio: 'pipe',
      });
    }).toThrow();
  });

  it('passes when the scanned path contains only canonical files', () => {
    createFixtureFile(fixtureRoot, 'components/ui/Button.tsx');

    expect(() => {
      execFileSync('bash', [scriptPath], {
        cwd: repoRoot,
        env: {
          ...process.env,
          DUPLICATE_SCAN_PATHS: path.join(fixtureRoot, 'components'),
        },
        stdio: 'pipe',
      });
    }).not.toThrow();
  });

  it('ignores duplicate suffix artifacts inside node_modules', () => {
    createFixtureFile(fixtureRoot, 'workers/src/index.ts');
    createFixtureFile(fixtureRoot, 'workers/node_modules/pkg/index 2.js', 'module.exports = {};\n');

    expect(() => {
      execFileSync('bash', [scriptPath], {
        cwd: repoRoot,
        env: {
          ...process.env,
          DUPLICATE_SCAN_PATHS: path.join(fixtureRoot, 'workers'),
        },
        stdio: 'pipe',
      });
    }).not.toThrow();
  });
});
