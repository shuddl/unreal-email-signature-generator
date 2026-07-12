import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Card, Divider, ScreenHeader, Text } from '../../../components/ui';
import { colors, spacing } from '../../../lib/constants/design';
import { Features } from '../../../lib/constants/features';

type RouteItem = {
  title: string;
  subtitle: string;
  href: '/settings' | '/notifications' | '/org' | '/integrations' | '/profile' | '/paywall';
};

function RouteRow({
  title,
  subtitle,
  onPress,
  isLast,
}: RouteItem & { onPress: () => void; isLast: boolean }) {
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${subtitle}`}
        onPress={onPress}
        style={({ pressed }) => [styles.routeRow, pressed && styles.routeRowPressed]}
      >
        <View style={styles.routeCopy}>
          <Text variant="title" color={colors.fg}>
            {title}
          </Text>
          <Text variant="body" color={colors.fgSecondary} style={styles.routeSubtitle}>
            {subtitle}
          </Text>
        </View>
        <Text variant="caption" color={colors.fgSecondary} style={styles.routeArrow}>
          →
        </Text>
      </Pressable>
      {!isLast ? <Divider /> : null}
    </>
  );
}

function RouteGroup({
  eyebrow,
  title,
  body,
  routes,
  onNavigate,
}: {
  eyebrow: string;
  title: string;
  body: string;
  routes: RouteItem[];
  onNavigate: (href: RouteItem['href']) => void;
}) {
  if (routes.length === 0) return null;

  return (
    <View style={styles.group}>
      <Text variant="caption" color={colors.coral}>
        {eyebrow}
      </Text>
      <Text variant="headline" color={colors.fg} style={styles.groupTitle}>
        {title}
      </Text>
      <Text variant="body" color={colors.fgSecondary} style={styles.groupBody}>
        {body}
      </Text>
      <Card padding={0} style={styles.groupCard}>
        {routes.map((route, index) => (
          <RouteRow
            key={route.title}
            {...route}
            isLast={index === routes.length - 1}
            onPress={() => onNavigate(route.href)}
          />
        ))}
      </Card>
    </View>
  );
}

export default function ConfigScreen() {
  const router = useRouter();

  const navigate = (href: RouteItem['href']) => {
    router.push(href);
  };

  const workspaceRoutes: RouteItem[] = [
    {
      title: 'SETTINGS',
      subtitle: 'Notifications, digests, and account-level preferences',
      href: '/settings',
    },
    {
      title: 'NOTIFICATIONS',
      subtitle: 'Review alerts, digests, and recent delivery updates',
      href: '/notifications',
    },
  ];

  const sharedRoutes: RouteItem[] = [
    {
      title: 'ORGANIZATION',
      subtitle: 'Team members, roles, brand kit, and deployment controls',
      href: '/org',
    },
    {
      title: 'INTEGRATIONS',
      subtitle: 'CRM, Slack, and workflow connections',
      href: '/integrations',
    },
  ];

  const accountRoutes: RouteItem[] = [
    {
      title: 'PROFILE',
      subtitle: 'Name, company, and signature identity details',
      href: '/profile',
    },
    Features.paywall
      ? {
          title: 'UPGRADE',
          subtitle: 'Plans, premium templates, and monetization controls',
          href: '/paywall',
        }
      : null,
  ].filter(Boolean) as RouteItem[];

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <ScreenHeader title="CONFIG." />
        <Divider />

        <View style={styles.hero}>
          <Text variant="caption" color={colors.coral}>
            WORKSPACE CONTROL
          </Text>
          <Text variant="headline" color={colors.fg} style={styles.heroTitle}>
            Run your signature system from one place.
          </Text>
          <Text variant="body" color={colors.fgSecondary} style={styles.heroBody}>
            Move between daily settings, team controls, and account upgrades without hunting through
            utility screens.
          </Text>
        </View>

        <RouteGroup
          eyebrow="WORKSPACE"
          title="Daily controls"
          body="Tune alerts, delivery preferences, and the operational surfaces you open most."
          routes={workspaceRoutes}
          onNavigate={navigate}
        />

        <RouteGroup
          eyebrow="TEAM + BRAND"
          title="Shared systems"
          body="Manage organization-wide controls, brand enforcement, and external workspace integrations."
          routes={sharedRoutes}
          onNavigate={navigate}
        />

        <RouteGroup
          eyebrow="ACCOUNT"
          title="Identity + plan"
          body="Update your profile data, then adjust access and billing when you are ready to scale."
          routes={accountRoutes}
          onNavigate={navigate}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: {
    paddingBottom: spacing.xxl,
  },
  hero: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  heroTitle: {
    maxWidth: 280,
  },
  heroBody: {
    maxWidth: 320,
  },
  group: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    gap: spacing.sm,
  },
  groupTitle: {
    marginTop: -spacing.xs,
  },
  groupBody: {
    maxWidth: 320,
  },
  groupCard: {
    marginTop: spacing.xs,
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  routeRowPressed: {
    backgroundColor: colors.bg,
  },
  routeCopy: {
    flex: 1,
    minWidth: 0,
  },
  routeSubtitle: {
    marginTop: spacing.xs / 2,
  },
  routeArrow: {
    letterSpacing: 0,
  },
});
