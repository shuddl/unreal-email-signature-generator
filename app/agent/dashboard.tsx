import { useEffect } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Appbar, Card, Text, Button, Badge, ActivityIndicator } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAgentProfileStore } from '../../lib/stores/agent-profile';
import { useAgentTasksStore } from '../../lib/stores/agent-tasks';
import { spacing, borderRadius } from '../../lib/constants/theme';

// ─── Hub link card config ─────────────────────────────────────────────────────

interface HubCard {
  title: string;
  description: string;
  icon: string;
  pathname: string;
  badge?: number;
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AgentDashboardScreen() {
  const { profile, isLoading: profileLoading, loadProfile } = useAgentProfileStore();
  const { tasks, pendingCount, isLoading: tasksLoading, loadTasks } = useAgentTasksStore();

  useEffect(() => {
    loadProfile();
    loadTasks();
  }, []);

  const isLoading = profileLoading || tasksLoading;

  // Find most recent brief date from completed brief tasks
  const lastBriefTask = tasks
    .filter((t) => t.type === 'brief' && t.status === 'completed')
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0];

  const lastBriefDate = lastBriefTask ? formatDate(lastBriefTask.updatedAt) : 'Not run yet';

  // Top variant from tasks payload
  const topVariantTask = tasks
    .filter((t) => t.type === 'experiment' && t.payload?.variantName)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];

  const topVariantCta = topVariantTask ? String(topVariantTask.payload?.variantName ?? '') : null;

  const hubCards: HubCard[] = [
    {
      title: 'Work Inbox',
      description: 'Review and approve agent task proposals',
      icon: 'inbox-outline',
      pathname: '/agent/inbox',
      badge: pendingCount > 0 ? pendingCount : undefined,
    },
    {
      title: 'Daily Brief',
      description: 'Performance summary and recommended actions',
      icon: 'lightning-bolt-outline',
      pathname: '/agent/brief',
    },
    {
      title: 'Signature Lab',
      description: 'Create and A/B test signature variants with tracked CTAs',
      icon: 'test-tube',
      pathname: '/agent/signature-lab',
    },
    {
      title: 'Campaign Console',
      description: 'Manage active, testing, draft, and scheduled campaigns',
      icon: 'bullhorn-outline',
      pathname: '/agent/campaign-console',
    },
    {
      title: 'Agent Profile',
      description: 'Edit role template, tone, and authority settings',
      icon: 'account-cog-outline',
      pathname: '/agent/profile',
    },
  ];

  if (isLoading && !profile) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content
          title="Agent Dashboard"
          subtitle={profile ? profile.roleTitle : 'Marketing Operations'}
        />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Summary card */}
        <Card mode="outlined" style={styles.summaryCard}>
          <Card.Title
            title="Agent Summary"
            left={(props) => (
              <MaterialCommunityIcons name="robot-outline" size={props.size} color="#2563EB" />
            )}
          />
          <Card.Content>
            <View style={styles.summaryRow}>
              <View style={styles.summaryItem}>
                <Text variant="headlineMedium" style={styles.summaryNumber}>
                  {pendingCount}
                </Text>
                <Text variant="labelSmall" style={styles.summaryLabel}>
                  Pending tasks
                </Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryItem}>
                <Text variant="bodySmall" style={styles.summaryText} numberOfLines={2}>
                  {lastBriefDate}
                </Text>
                <Text variant="labelSmall" style={styles.summaryLabel}>
                  Last brief
                </Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryItem}>
                <Text variant="bodySmall" style={styles.summaryText} numberOfLines={2}>
                  {topVariantCta ?? 'None yet'}
                </Text>
                <Text variant="labelSmall" style={styles.summaryLabel}>
                  Top variant
                </Text>
              </View>
            </View>
          </Card.Content>
        </Card>

        {/* Hub navigation cards */}
        {hubCards.map((card) => (
          <Card
            key={card.pathname}
            mode="outlined"
            onPress={() => router.push({ pathname: card.pathname } as any)}
            style={styles.hubCard}
            accessibilityLabel={`Navigate to ${card.title}`}
          >
            <Card.Content style={styles.hubCardContent}>
              <View style={styles.hubCardRow}>
                <View style={styles.hubIconContainer}>
                  <MaterialCommunityIcons
                    name={card.icon as keyof typeof MaterialCommunityIcons.glyphMap}
                    size={28}
                    color="#2563EB"
                  />
                </View>
                <View style={styles.hubTextArea}>
                  <View style={styles.hubTitleRow}>
                    <Text variant="titleMedium" style={styles.hubTitle}>
                      {card.title}
                    </Text>
                    {card.badge !== undefined && <Badge style={styles.badge}>{card.badge}</Badge>}
                  </View>
                  <Text variant="bodySmall" style={styles.hubDescription}>
                    {card.description}
                  </Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={20} color="#94A3B8" />
              </View>
            </Card.Content>
          </Card>
        ))}

        {/* Agent status */}
        {profile && (
          <Card mode="outlined" style={styles.statusCard}>
            <Card.Content>
              <Text variant="labelMedium" style={styles.statusLabel}>
                Authority level
              </Text>
              <Text variant="bodyMedium">
                {profile.authorityLevel === 'suggest' &&
                  'Suggest only — all tasks need your approval'}
                {profile.authorityLevel === 'semi-auto' &&
                  'Semi-auto — low-risk tasks run automatically'}
                {profile.authorityLevel === 'auto' && 'Full auto — agent operates end-to-end'}
              </Text>
            </Card.Content>
          </Card>
        )}
      </ScrollView>
    </View>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xxl },
  summaryCard: { borderRadius: borderRadius.md },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: spacing.sm,
  },
  summaryItem: { flex: 1, alignItems: 'center', gap: spacing.xs },
  summaryNumber: { fontWeight: '700', color: '#2563EB' },
  summaryText: { color: '#0F172A', textAlign: 'center', fontWeight: '600' },
  summaryLabel: { color: '#94A3B8', textAlign: 'center' },
  summaryDivider: { width: 1, height: 40, backgroundColor: '#E2E8F0' },
  hubCard: { borderRadius: borderRadius.md },
  hubCardContent: { paddingVertical: spacing.sm },
  hubCardRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  hubIconContainer: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.sm,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hubTextArea: { flex: 1 },
  hubTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  hubTitle: { fontWeight: '600', color: '#0F172A' },
  hubDescription: { color: '#64748B', marginTop: 2 },
  badge: { backgroundColor: '#EF4444' },
  statusCard: { borderRadius: borderRadius.md },
  statusLabel: { color: '#94A3B8', marginBottom: spacing.xs },
});
