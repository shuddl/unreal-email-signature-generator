# Local Environment Health Runbook

This runbook keeps local build and validation workflows stable when disk pressure causes tool failures like:

- `ENOSPC: no space left on device`
- `npx expo config --type public` failures during App Store prep

## Phase 0 Launch Audit Checkpoint (2026-07-12)

Toolchain observed locally:

- Node.js `v20.11.1`
- npm `10.2.4`
- Ruby `2.6.10p210`
- CocoaPods `1.16.2`
- Xcode `26.6` (`17F113`)

Frontend visibility:

- Expo web started from the healthy checkout and served successfully on `http://localhost:8083`.
- Expo noted that `--non-interactive` is not supported and recommends `CI=1` for non-interactive startup.

Required Phase 0 gates:

- `npm run check:duplicate-artifacts`: passed.
- `npm run typecheck`: passed.
- `npm run lint`: passed with one existing hook dependency warning in `app/setup/review.tsx`.
- `npm run format:check`: passed.
- `npm run test:ci`: passed, `220` suites / `1977` tests / `32` snapshots.
- `npm run security:secrets`: passed.
- `cd workers && npm run typecheck`: passed.
- `npx expo-doctor`: passed `18/18` checks and warned that local Node.js is below the supported range.

Native reproducibility gate:

- `cd ios && pod install --no-repo-update --verbose`: passed. CocoaPods reported `98` dependencies from the Podfile and `105` total pods installed.
- `xcodebuild -workspace ios/EmailSiggy.xcworkspace -scheme EmailSiggy -configuration Debug -destination 'platform=iOS Simulator,id=73F8E192-47D1-49D4-9C1B-EDE3D8370980' -derivedDataPath ios/build/XcodeDerivedData build`: passed with `BUILD SUCCEEDED`.

Native warnings to track separately:

- `pod install` prints React Native's deprecation notice for direct pod installs and recommends Expo's `npx expo run:ios` path.
- Xcode emitted `DVTDeviceOperation` warnings for an empty build number while resolving simulator runtimes.
- Third-party pods emitted script-phase, deployment-target, duplicate-library, and documentation/nullability warnings; none failed the simulator build.

## Quick Triage

Run baseline checks:

```bash
df -h /System/Volumes/Data
du -hd 1 ~/Library/Caches 2>/dev/null | sort -h | tail -n 20
du -hd 1 ~/.npm 2>/dev/null | sort -h | tail -n 20
du -hd 1 ~/Library/Developer 2>/dev/null | sort -h | tail -n 20
```

If available space is low, clean regenerable caches first.

## Safe Cache Cleanup (Regenerable)

Prefer tool-native cleanup commands:

```bash
npm cache clean --force
npx clear-npx-cache
pnpm store prune
python3 -m pip cache purge
yarn cache clean
pod cache clean --all
npx playwright uninstall --all
npx playwright clear-cache
brew cleanup -s
xcrun simctl delete unavailable
```

## Validation Gate

After cleanup, verify Expo config resolution:

```bash
npx expo config --type public
```

If this command succeeds, build validation is unblocked for App Store asset/config checks.

## Escalation Rules

If safe cache cleanup is insufficient:

1. Re-measure with `df -h /System/Volumes/Data`.
2. Capture top consumers in:
   - `~/Library/Application Support`
   - `~/Library/Containers`
   - `~/Library/Group Containers`
3. Treat non-regenerable app data cleanup as manual/owner decision.
4. Record blocker details in Linear with quantified sizes and suggested options.

## Operational Target

- Preferred free space target: `>= 15 GB`
- Minimum practical target for immediate Expo validation: command success on `npx expo config --type public`
