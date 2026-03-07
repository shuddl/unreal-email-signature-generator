# Audit Completion Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Close out the remaining audit gaps and merge feat/phase2-block-system → main.

**Architecture:** The `docs/plans/2026-03-05-integrations-completion.md` audit plan is already ~95% implemented. All critical fixes (P0-001 Gemini+R2 upload, P0-002 banner impressions RPC, P2-001 Resend email, P2-002 banner-to-signature), all type improvements (P4-001 union types), and tsconfig exclusion (P4-002) are done. The one genuine gap is 7 duplicate test files in `__tests__/workers/` (filenames contain a space + "2") that double-count every worker test suite.

**Tech Stack:** jest-expo, git, GitHub CLI (gh)

---

## Status Check: What Is Already Done

Before touching anything, verify the known-complete items so you don't re-implement them.

Run: `npx jest --no-coverage 2>&1 | tail -5`

Expected output:
```
Test Suites: 117 passed, 117 total
Tests:       1179 passed, 1179 total
```

If that passes, proceed. If not, stop and investigate.

---

### Task 1: Remove Duplicate Worker Test Files

**Files:**
- Delete: `__tests__/workers/banner-handler.test 2.ts`
- Delete: `__tests__/workers/banner-impression-rpc.test 2.ts`
- Delete: `__tests__/workers/extract-geo.test 2.ts`
- Delete: `__tests__/workers/log-event.test 2.ts`
- Delete: `__tests__/workers/parse-user-agent.test 2.ts`
- Delete: `__tests__/workers/schedule-resolver.test 2.ts`
- Delete: `__tests__/workers/upload-route.test 2.ts`

**Context:** Each file in `__tests__/workers/` has an exact duplicate named `<original> 2.ts`. These are copy-paste accidents — identical content, identical tests. They inflate the suite count from 110 → 117 and the test count by ~80 tests. Jest picks them up because the glob `**/*.test.ts` matches filenames with spaces.

**Step 1: Confirm the duplicates are exact copies**

Run:
```bash
diff "__tests__/workers/banner-handler.test.ts" "__tests__/workers/banner-handler.test 2.ts"
diff "__tests__/workers/upload-route.test.ts" "__tests__/workers/upload-route.test 2.ts"
```

Expected: no output (files are identical). If there are differences, stop and investigate before deleting.

**Step 2: Delete all 7 duplicate files**

Run:
```bash
rm "__tests__/workers/banner-handler.test 2.ts"
rm "__tests__/workers/banner-impression-rpc.test 2.ts"
rm "__tests__/workers/extract-geo.test 2.ts"
rm "__tests__/workers/log-event.test 2.ts"
rm "__tests__/workers/parse-user-agent.test 2.ts"
rm "__tests__/workers/schedule-resolver.test 2.ts"
rm "__tests__/workers/upload-route.test 2.ts"
```

**Step 3: Run the worker tests to verify originals still pass**

Run: `npx jest --testPathPattern="workers/" --no-coverage`

Expected:
```
Test Suites: 7 passed, 7 total
Tests:       80 passed, 80 total
```

(Previously 14 suites / 80 tests because each suite ran twice. Now 7 suites / same tests.)

**Step 4: Run the full test suite**

Run: `npx jest --no-coverage 2>&1 | tail -5`

Expected:
```
Test Suites: 110 passed, 110 total
Tests:       1179 passed, 1179 total
```

(Suite count drops by 7, test count stays the same since each " 2.ts" ran the same tests.)

**Step 5: Commit**

```bash
git add -u
git commit -m "test: remove 7 duplicate worker test files (copy-paste artifacts)"
```

---

### Task 2: Merge feat/phase2-block-system → main

**Context:** The branch `feat/phase2-block-system` contains all work from phases 3–14. The local `main` is 41 commits behind this branch (already ahead of `origin/main` by 41 commits, meaning `origin/main` is the old baseline). The goal is to merge the feature branch into `main` locally.

**Step 1: Switch to main and verify state**

```bash
git checkout main
git log --oneline -3
```

Expected: the last few commits should be the pre-phase-3 baseline (up to Phase 2).

**Step 2: Merge the feature branch**

```bash
git merge feat/phase2-block-system --no-ff -m "feat: merge phases 3-14 — UI overhaul, dynamic blocks, campaigns, automations, org, integrations, monetization"
```

The `--no-ff` flag creates a merge commit so the feature history is preserved as a unit.

**Step 3: Verify tests on merged result**

Run: `npx jest --no-coverage 2>&1 | tail -5`

Expected:
```
Test Suites: 110 passed, 110 total
Tests:       1179 passed, 1179 total
```

If any tests fail, stop. Do NOT push with failing tests.

**Step 4: Delete the feature branch (local)**

```bash
git branch -d feat/phase2-block-system
```

**Step 5: Push main to origin**

```bash
git push origin main
```

Expected: push succeeds and `feat/phase2-block-system` is now integrated.

---

### Task 3: Verify and Close Out

**Step 1: Confirm origin is up to date**

```bash
git log --oneline origin/main..HEAD
```

Expected: empty (no unpushed commits).

**Step 2: Final test run on main**

```bash
npx jest --no-coverage 2>&1 | tail -5
```

Expected: 110 suites, 1179 tests, all passing.

**Step 3: Tag the release (optional but recommended)**

```bash
git tag -a v1.0.0 -m "v1.0.0 — all 14 phases complete, brutalist UI system, 110 test suites"
git push origin v1.0.0
```

Done. The repository is clean, tested, and on main.
