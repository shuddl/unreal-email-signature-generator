# Email Siggy — Technical Difficulty Audit
> Generated: 2026-03-03

## Critical Issues

### 1. Expo Router Typed Routes with Dynamic Paths
**Files:** `app/integrations/index.tsx:161`, `app/onboarding/index.tsx:52,59`
**Error:**
```
TS2345: Argument of type '"/integrations/setup?provider=calendly"' is not assignable
to parameter of type '"/" | "/banners" | RelativePathString | ...'.
```
**Why hard:** Expo Router's strict union type doesn't accept computed string literals with query params or tab group names like `/(tabs)`.

---

## Important Issues

### 2. `as unknown as TargetType` Casts (17+ locations)
**Files:** `lib/html-generator/blocks/*.ts` (all 17 block renderers)
**Pattern:** `const config = block.config as unknown as CountdownBlockConfig;`
**Why hard:** DB stores config as `Record<string, unknown>`. No runtime validation — malformed DB JSON silently fails at render time. Zod or io-ts would fix but requires schema per block type.

### 3. `supabase.from as any` in 3 Stores
**Files:** `lib/stores/integrations.ts` (5×), `lib/stores/notifications.ts` (4×), `lib/stores/automations.ts` (3×)
**Why hard:** Tables not in Supabase auto-generated types. Need `supabase gen types typescript` re-run after migrations, plus CI gate to catch drift.

### 4. Jest Mocking Complexity (100+ lines per store test)
**Files:** `__tests__/stores/*.test.ts`
**Why hard:** No official Supabase jest mock factory. Every test hand-rolls 50-100 lines of `jest.fn()` chains. Brittle — one method name change breaks everything.

### 5. Zustand Store Boilerplate (17 stores × same pattern)
**Files:** `lib/stores/*.ts` (17 files, 2,435 LOC total)
**Why hard:** Every store reimplements: Row type, Record type, `toRecord()`, store interface, Zustand boilerplate, and error handling. Adding one DB column = 5 edit points per store.

### 6. Edge Functions Duplicate App Logic (Deno boundary)
**Files:** `supabase/functions/generate-banner/index.ts`, `supabase/functions/enrich/index.ts`
**Why hard:** Deno edge functions can't import from `lib/`. Prompt builder and HTML parsing logic maintained in two places with comment "keep in sync."

### 7. iOS Build Fragility (Pods + secrets)
**Files:** `ios/Podfile`, `ios/.xcode.env`, `.github/workflows/deploy.yml`
**Why hard:** First iOS build requires manual `pod install`, `.xcode.env.local` creation, and 3 CI secrets. No `make ios-clean` command. Pods out-of-sync = cryptic linker errors.

### 8. jest-expo Fragile with Node Version Changes
**Files:** `package.json` jest config, `.github/workflows/ci.yml`
**Why hard:** Babel transpilation breaks on Node 18→20 upgrade. Mock hoisting order causes `import/first` lint warnings (71 total). No official patterns for Supabase mock reuse.

### 9. Cloudflare Worker Types (Fragile Exclusion)
**Files:** `workers/src/types.ts`, `tsconfig.json:10`
**Why hard:** `R2Bucket`/`KVNamespace` globals only exist in `workers/tsconfig.json`. Root tsconfig excludes workers but fragile — anyone removing that exclude breaks CI.

---

## Low Priority

### 10. Send Test Email Not Wired
**File:** `supabase/functions/send-test-email/index.ts:70`
**TODO:** Wire Resend API when key configured.

### 11. 71 ESLint Warnings
**Cause:** `import/first` violations from jest.mock() hoisting; cannot be fixed without restructuring all test files.

### 12. Node Modules 1.4 GB (No Monorepo)
**Impact:** 90+ second `npm ci`. Separate `workers/node_modules/` 62 MB.

---

## Skills Needed

| Difficulty | Skill to Create | Impact |
|---|---|---|
| Expo Router dynamic routes | `expo-router-typed-routes` | Fix 3 TS errors |
| DB config validation | `zod-db-config-validation` | Replace 17 unsafe casts |
| Supabase type generation | `supabase-typegen` | Fix `as any` in 3 stores |
| Jest Supabase mocks | `jest-supabase-mock-factory` | Reduce test boilerplate 70% |
| iOS simulator runtime | `ios-simulator-runtime` | Fix iOS 26 runtime gap |
| Edge function shared logic | `deno-shared-logic-pattern` | Document Deno boundary |
