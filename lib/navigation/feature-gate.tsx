/**
 * Feature gate component for screens that should be unreachable until a
 * feature flag is enabled. Renders a Redirect to the safe fallback so
 * deep links and back-stack restorations cannot reach a flagged-off
 * screen, regardless of how the user got there.
 *
 * Usage at the top of any screen:
 *
 *   export default function MyScreen() {
 *     return (
 *       <FeatureGate flag="agent">
 *         <MyScreenInner />
 *       </FeatureGate>
 *     );
 *   }
 */

import type { ReactNode } from 'react';
import { Redirect } from 'expo-router';
import { Features, type FeatureFlag } from '../constants/features';

interface FeatureGateProps {
  flag: FeatureFlag | FeatureFlag[];
  /** Where to send the user if the feature is off. Defaults to the work tab. */
  fallbackHref?: string;
  children: ReactNode;
}

/**
 * Renders children only if every listed flag is enabled. If any flag is
 * off, the user is redirected to fallbackHref. The redirect is fail-safe
 * by design — there is no escape hatch for "render anyway".
 */
export function FeatureGate({
  flag,
  fallbackHref = '/(tabs)/work',
  children,
}: FeatureGateProps) {
  const flags = Array.isArray(flag) ? flag : [flag];
  const allEnabled = flags.every((f) => Features[f]);

  if (!allEnabled) {
    return <Redirect href={fallbackHref as never} />;
  }

  return <>{children}</>;
}
