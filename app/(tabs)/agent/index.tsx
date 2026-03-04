import { useEffect } from 'react';
import { router } from 'expo-router';
import { useAgentProfileStore } from '../../../lib/stores/agent-profile';
import { ActivityIndicator, View } from 'react-native';

export default function AgentTabEntry() {
  const { profile, isLoading, loadProfile } = useAgentProfileStore();

  useEffect(() => {
    loadProfile();
  }, []);

  useEffect(() => {
    if (!isLoading) {
      if (profile) {
        router.replace('/agent/dashboard' as any);
      } else {
        router.replace('/agent/index' as any);
      }
    }
  }, [isLoading, profile]);

  return <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}><ActivityIndicator /></View>;
}
