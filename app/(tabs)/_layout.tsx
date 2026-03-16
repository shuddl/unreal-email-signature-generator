import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Tabs, Redirect } from 'expo-router';
import { useAuthStore } from '../../lib/stores/auth';
import { colors, type, spacing } from '../../lib/constants/design';

const TAB_CONFIG = [
  { name: 'work/index', label: 'WORK' },
  { name: 'create/index', label: 'CREATE' },
  { name: 'command/index', label: 'COMMAND' },
  { name: 'config/index', label: 'CONFIG' },
] as const;

const PRIMARY_TAB_NAMES = new Set(TAB_CONFIG.map((tab) => tab.name));
const HIDDEN_TAB_ROUTES = [
  'agent/index',
  'analytics/index',
  'banners/index',
  'campaigns/index',
  'settings/index',
  'signatures/index',
  'signatures/ai-generate',
] as const;

function TabBar({ state, navigation }: any) {
  const visibleRoutes = state.routes.filter((route: any) => PRIMARY_TAB_NAMES.has(route.name));
  const activeRouteKey = state.routes[state.index]?.key;

  return (
    <View style={styles.tabBar}>
      {visibleRoutes.map((route: any) => {
        const isFocused = route.key === activeRouteKey;
        const label = TAB_CONFIG.find((tab) => tab.name === route.name)?.label ?? route.name.toUpperCase();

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
      {TAB_CONFIG.map((tab) => (
        <Tabs.Screen key={tab.name} name={tab.name} />
      ))}
      {HIDDEN_TAB_ROUTES.map((routeName) => (
        <Tabs.Screen key={routeName} name={routeName} options={{ href: null }} />
      ))}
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
