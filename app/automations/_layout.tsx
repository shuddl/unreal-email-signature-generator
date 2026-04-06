import { Stack } from 'expo-router';
import { FeatureGate } from '../../lib/navigation/feature-gate';

export default function AutomationsLayout() {
  return (
    <FeatureGate flag="automations">
      <Stack screenOptions={{ headerShown: false }} />
    </FeatureGate>
  );
}
