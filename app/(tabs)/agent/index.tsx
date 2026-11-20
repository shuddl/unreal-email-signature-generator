import { useEffect } from 'react';
import { router } from 'expo-router';
import { useAgentProfileStore } from '../../../lib/stores/agent-profile';
import { ActivityIndicator, View } from 'react-native';
import { FeatureGate } from '../../../lib/navigation/feature-gate';

export default function AgentTabEntry() {
  return (
    <FeatureGate flag="agent">
      <AgentTabEntryInner />
    </FeatureGate>
  );
}

function AgentTabEntryInner() {
  const { profile, isLoading, loadProfile } = useAgentProfileStore();

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    if (!isLoading) {
      if (profile) {
        router.replace('/agent/dashboard');
      } else {
        router.replace('/agent');
      }
    }
  }, [isLoading, profile]);

  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
      <ActivityIndicator />
    </View>
  );
}
