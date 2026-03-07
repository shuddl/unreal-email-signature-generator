import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Tabs, Redirect } from 'expo-router';
import { useAuthStore } from '../../lib/stores/auth';
import { colors, type, spacing } from '../../lib/constants/design';

const TAB_CONFIG = [
  { name: 'work', label: 'WORK' },
  { name: 'create', label: 'CREATE' },
  { name: 'command', label: 'COMMAND' },
  { name: 'config', label: 'CONFIG' },
] as const;

function TabBar({ state, navigation }: any) {
  return (
    <View style={styles.tabBar}>
      {state.routes.map((route: any, index: number) => {
        const isFocused = state.index === index;
        const label = TAB_CONFIG[index]?.label ?? route.name.toUpperCase();

        return (
          <Pressable
            key={route.key}
            onPress={() => { if (!isFocused) navigation.navigate(route.name); }}
            style={styles.tab}
          >
            <Text style={[styles.tabLabel, isFocused && styles.tabLabelActive]}>
              {label}
            </Text>
            {isFocused && <View style={styles.activeIndicator} />}
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="work" />
      <Tabs.Screen name="create" />
      <Tabs.Screen name="command" />
      <Tabs.Screen name="config" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.bg,
    borderTopWidth: 0.5,
    borderTopColor: colors.border,
    paddingBottom: 28,
    paddingTop: spacing.sm,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.xs,
    gap: 4,
  },
  tabLabel: { ...type.caption, color: colors.fgSecondary },
  tabLabelActive: { color: colors.fg },
  activeIndicator: {
    height: 1.5,
    width: 20,
    backgroundColor: colors.coral,
  },
});
