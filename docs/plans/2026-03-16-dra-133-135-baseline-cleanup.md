# DRA-133 + DRA-135 Baseline Cleanup Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Remove duplicate artifacts, clear obsolete snapshots, and restore a trustworthy repo baseline where local and CI checks exit cleanly.

**Architecture:** Treat the cleanup in two layers. First, close `DRA-135` by removing duplicate-suffix files and expanding the guardrail so the repo cannot regress. Second, close `DRA-133` by re-running the same command sequence used in CI and fixing any remaining baseline failures. Keep ESLint warning burn-down out of this work; that is tracked separately in `DRA-272`.

**Tech Stack:** Bash, Node.js, TypeScript, Jest, Expo, ESLint, GitHub Actions.

---

### Task 1: Expand the Duplicate Artifact Guardrail

**Files:**
- Modify: `scripts/check-no-duplicate-suffix.sh`
- Create: `__tests__/scripts/check-no-duplicate-suffix.test.ts`
- Check: `.github/workflows/ci.yml`

**Step 1: Write the failing test**

Create `__tests__/scripts/check-no-duplicate-suffix.test.ts` that:
- spawns `bash scripts/check-no-duplicate-suffix.sh`
- passes a fixture root via an env var such as `DUPLICATE_SCAN_PATHS`
- asserts the script fails on `" 2"` and `" 3"` suffixed files
- asserts the script passes when only canonical files exist

Example assertion skeleton:

```ts
import { execFileSync } from 'node:child_process';
import path from 'node:path';

it('fails when duplicate suffix artifacts exist', () => {
  const fixtureRoot = path.join(__dirname, 'fixtures', 'duplicate-artifacts');
  expect(() => {
    execFileSync('bash', ['scripts/check-no-duplicate-suffix.sh'], {
      cwd: path.join(__dirname, '..', '..'),
      env: {
        ...process.env,
        DUPLICATE_SCAN_PATHS: fixtureRoot,
      },
      stdio: 'pipe',
    });
  }).toThrow();
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- __tests__/scripts/check-no-duplicate-suffix.test.ts --runInBand`
Expected: FAIL because the current script only scans a narrow path set and only catches `" 2"`.

**Step 3: Write minimal implementation**

Update `scripts/check-no-duplicate-suffix.sh` to:
- accept `DUPLICATE_SCAN_PATHS` from the environment for testability
- default to scanning: `app`, `components`, `lib`, `workers`, `__tests__`, `docs`, `supabase/functions`, `supabase/migrations`, `extension`
- fail on both `* 2*` and `* 3*`
- keep the required UI primitive existence check

**Step 4: Run test to verify it passes**

Run: `npm test -- __tests__/scripts/check-no-duplicate-suffix.test.ts --runInBand`
Expected: PASS

**Step 5: Commit**

```bash
git add scripts/check-no-duplicate-suffix.sh __tests__/scripts/check-no-duplicate-suffix.test.ts
git commit -m "test(ci): harden duplicate artifact guardrail"
```

### Task 2: Remove Obsolete Snapshot Duplicates

**Files:**
- Delete: `__tests__/html-generator/__snapshots__/integration.test.ts 2.snap`
- Delete: `__tests__/html-generator/__snapshots__/snapshots.test.ts 2.snap`
- Delete: `__tests__/html-generator/layouts/__snapshots__/card.test.ts 2.snap`
- Delete: `__tests__/html-generator/layouts/__snapshots__/horizontal.test.ts 2.snap`
- Delete: `__tests__/html-generator/layouts/__snapshots__/hybrid.test.ts 2.snap`
- Delete: `__tests__/html-generator/layouts/__snapshots__/two-column.test.ts 2.snap`
- Delete: `__tests__/html-generator/layouts/__snapshots__/vertical.test.ts 2.snap`
- Delete: all `__tests__/html-generator/blocks/__snapshots__/* 2.snap`

**Step 1: Verify the failing baseline**

Run: `npm test -- __tests__/html-generator --runInBand`
Expected: PASS on assertions but non-zero exit due to obsolete snapshot files.

**Step 2: Remove only duplicate snapshot artifacts that have canonical `.snap` twins**

Run:

```bash
find __tests__/html-generator -name '* 2.snap' -print
```

Delete the `24` duplicate snapshot files only after confirming the canonical `.snap` file exists beside each one.

**Step 3: Run the focused snapshot suite**

Run: `npm test -- __tests__/html-generator --runInBand`
Expected: PASS with zero obsolete snapshot warnings.

**Step 4: Commit**

```bash
git add __tests__/html-generator
git commit -m "test(html): remove obsolete duplicate snapshots"
```

### Task 3: Reconcile Duplicate UI Primitive Artifacts

**Files:**
- Delete or reconcile: `components/ui/Button 3.tsx`
- Delete or reconcile: `components/ui/Card 3.tsx`
- Delete or reconcile: `components/ui/Divider 3.tsx`
- Delete or reconcile: `components/ui/EmptyState 3.tsx`
- Delete or reconcile: `components/ui/Input 3.tsx`
- Delete or reconcile: `components/ui/ListItem 3.tsx`
- Delete or reconcile: `components/ui/ScreenHeader 3.tsx`
- Delete or reconcile: `components/ui/Stat 3.tsx`
- Delete or reconcile: `components/ui/Text 3.tsx`
- Delete or reconcile: `components/ui/index 3.ts`

**Step 1: Diff each duplicate against its canonical file**

Run:

```bash
for file in components/ui/*\ 3.ts* components/ui/index\ 3.ts; do
  canonical="${file/ 3/}"
  diff -u "$canonical" "$file" || true
  echo "---"
done
```

Expected: each duplicate is either identical or stale. If any duplicate contains unique code, merge that code into the canonical file first.

**Step 2: Remove the duplicate files**

Delete only after canonical reconciliation is complete.

**Step 3: Run the guard script**

Run: `npm run check:duplicate-artifacts`
Expected: still FAIL because other duplicate classes remain.

**Step 4: Commit**

```bash
git add components/ui
git commit -m "refactor(ui): remove duplicate primitive artifacts"
```

### Task 4: Reconcile Duplicate Library and Worker Test Artifacts

**Files:**
- Reconcile and delete duplicate-suffix files under:
  - `lib/constants`
  - `lib/types`
  - `lib/stores`
  - `lib/html-generator/blocks`
  - `lib/html-generator/layouts`
  - `lib/enrichment`
  - `lib/agent`
  - `lib/banners`
  - `lib/services`
  - `lib/lifecycle`
  - `lib/templates`
  - `lib/scheduling`
  - `__tests__/workers`

**Step 1: Create a canonical inventory before deleting anything**

Run:

```bash
find lib __tests__/workers -type f \( -name '* 2.ts' -o -name '* 2.tsx' -o -name '* 3.ts' -o -name '* 3.tsx' \) | sort
```

Save the output into the working notes for the task.

**Step 2: Diff every duplicate against its canonical peer**

Run a loop similar to:

```bash
while IFS= read -r file; do
  canonical="${file/ 2/}"
  canonical="${canonical/ 3/}"
  diff -u "$canonical" "$file" || true
  echo "--- $file"
done < /tmp/dra135-lib-duplicates.txt
```

Expected: most duplicates are identical or stale copies. If a duplicate contains unique logic, merge that logic into the canonical file first.

**Step 3: Delete reconciled duplicates**

Delete the duplicate files once the canonical file is correct.

**Step 4: Run focused verification**

Run:
- `npm test -- __tests__/workers --runInBand`
- `npm test -- __tests__/html-generator --runInBand`
- `npm run typecheck`

Expected: PASS

**Step 5: Commit**

```bash
git add lib __tests__/workers
git commit -m "refactor(core): remove duplicate library and worker test artifacts"
```

### Task 5: Remove Duplicate Documentation Artifacts

**Files:**
- Delete or reconcile duplicate-suffix files under `docs/` and `docs/plans/`
- Special case: `docs/TECHNICAL_DEBT 2.md`

**Step 1: Diff duplicate docs against canonical docs**

Run:

```bash
find docs -type f \( -name '* 2.md' -o -name '* 3.md' \) | while read -r file; do
  canonical="${file/ 2/}"
  canonical="${canonical/ 3/}"
  diff -u "$canonical" "$file" || true
  echo "--- $file"
done
```

**Step 2: Merge any unique notes into the canonical docs, then delete duplicates**

Expected: `docs/plans/* 2.md` are archival duplicates unless they contain unique instructions.

**Step 3: Run the duplicate guard again**

Run: `npm run check:duplicate-artifacts`
Expected: PASS

**Step 4: Commit**

```bash
git add docs scripts/check-no-duplicate-suffix.sh __tests__/scripts/check-no-duplicate-suffix.test.ts
git commit -m "docs: remove duplicate documentation artifacts"
```

### Task 6: Close DRA-133 by Rebuilding the Local and CI Baseline

**Files:**
- Verify only: `package.json`, `.github/workflows/ci.yml`, `reports/jest-results.json`
- Update if necessary: `docs/TECHNICAL_DEBT.md`

**Step 1: Run the exact CI sequence locally**

Run:
- `npm run check:duplicate-artifacts`
- `npm run lint`
- `npm run typecheck`
- `npm run test:ci`

Expected:
- duplicate artifact check exits `0`
- lint exits `0` with warnings still allowed
- typecheck exits `0`
- test:ci exits `0` and writes `reports/jest-results.json`

**Step 2: Run the broader developer baseline**

Run: `npm test -- --runInBand`
Expected: PASS with exit `0`, no obsolete snapshot notice.

**Step 3: If any command still fails, fix only the baseline blocker**

Allowed in this task:
- Jest config or snapshot cleanup
- duplicate artifact guard parity with CI
- report path or command parity issues

Not allowed in this task:
- warning burn-down unrelated to command failure
- feature work
- design or product scope changes

**Step 4: Record residual warnings in docs and leave them to DRA-272**

Update `docs/TECHNICAL_DEBT.md` only if the warning inventory has changed materially.

**Step 5: Commit**

```bash
git add package.json .github/workflows/ci.yml docs/TECHNICAL_DEBT.md reports/jest-results.json
git commit -m "build(ci): restore clean local and CI baseline"
```

### Task 7: Update Linear Evidence and Close Criteria

**Files:**
- No repo files required

**Step 1: Comment on `DRA-135`**

Include:
- duplicate counts before and after
- confirmation that `npm run check:duplicate-artifacts` passes
- note whether any duplicates required reconciliation instead of simple deletion

**Step 2: Comment on `DRA-133`**

Include:
- exact command outputs for `lint`, `typecheck`, `test`, and `test:ci`
- explicit note that warning burn-down remains in `DRA-272`

**Step 3: Move issue states**

- `DRA-135` -> `In Review` or `Done` only after duplicate guard and file cleanup both pass
- `DRA-133` -> `In Review` or `Done` only after the full CI command sequence exits cleanly

