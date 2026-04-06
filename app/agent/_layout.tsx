import { Stack } from 'expo-router';
import { FeatureGate } from '../../lib/navigation/feature-gate';

export default function AgentLayout() {
  return (
    <FeatureGate flag="agent">
      <Stack screenOptions={{ headerShown: false }} />
    </FeatureGate>
  );
}
