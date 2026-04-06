import { Stack } from 'expo-router';
import { FeatureGate } from '../../lib/navigation/feature-gate';

export default function OrgLayout() {
  return (
    <FeatureGate flag="organizations">
      <Stack screenOptions={{ headerShown: false }} />
    </FeatureGate>
  );
}
