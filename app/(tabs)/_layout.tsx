import { Redirect, Tabs } from 'expo-router';
import { useTheme } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useAuthStore } from '../../lib/stores/auth';

export default function TabsLayout() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const theme = useTheme();

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTintColor: theme.colors.onSurface,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.onSurfaceVariant,
        tabBarStyle: { backgroundColor: theme.colors.surface },
      }}
    >
      <Tabs.Screen
        name="signatures/index"
        options={{
          title: 'Signatures',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="email-edit-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="templates/index"
        options={{
          title: 'Templates',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="palette-swatch-variant" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="analytics/index"
        options={{
          title: 'Analytics',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="chart-line" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="banners/index"
        options={{
          title: 'Banners',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="image-auto-adjust" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="campaigns/index"
        options={{
          title: 'Campaigns',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="calendar-clock" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="agent/index"
        options={{
          title: 'Agent',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="robot-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings/index"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="cog-outline" size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
