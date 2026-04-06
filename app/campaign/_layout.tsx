import { Stack } from 'expo-router';
import { FeatureGate } from '../../lib/navigation/feature-gate';

export default function CampaignLayout() {
  return (
    <FeatureGate flag="campaigns">
      <Stack screenOptions={{ headerShown: false }} />
    </FeatureGate>
  );
}
