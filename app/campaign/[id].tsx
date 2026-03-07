import { useCallback, useEffect, useState } from 'react';
import { View, ScrollView, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCampaignStore } from '../../lib/stores/campaigns';
import {
  Text,
  ScreenHeader,
  Card,
  Button,
  Divider,
} from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';
import type { CampaignStatus } from '../../lib/types/campaign';

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function CampaignDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { campaigns, loadCampaigns, updateStatus, deleteCampaign } = useCampaignStore();
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  const campaign = campaigns.find((c) => c.id === id);

  const handleStatusChange = useCallback(
    async (status: CampaignStatus) => {
      if (!campaign) return;
      await updateStatus(campaign.id, status);
      setNotice(`CAMPAIGN ${status.toUpperCase()}`);
      setTimeout(() => setNotice(null), 2500);
    },
    [campaign, updateStatus]
  );

  const handleDelete = useCallback(() => {
    if (!campaign) return;
    Alert.alert('Delete Campaign', `Delete "${campaign.name}"? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteCampaign(campaign.id);
          router.back();
        },
      },
    ]);
  }, [campaign, deleteCampaign, router]);

  if (!campaign) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="CAMPAIGN" showBack={true} />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.coral} />
        </View>
      </SafeAreaView>
    );
  }

  const rules = campaign.scheduleRules;

  const formatISO = (iso?: string) =>
    iso
      ? new Date(iso).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
        }).toUpperCase()
      : '—';

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="CAMPAIGN" showBack={true} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Title ─────────────────────────────────────────────────────── */}
        <Text variant="headline" style={styles.title}>
          {campaign.name.toUpperCase()}
        </Text>
        {campaign.description ? (
          <Text variant="body" color={colors.fgSecondary} style={styles.desc}>
            {campaign.description}
          </Text>
        ) : null}

        {/* ── Meta row ──────────────────────────────────────────────────── */}
        <View style={styles.metaRow}>
          <Text variant="caption" color={colors.fgSecondary}>
            {campaign.contentType.toUpperCase()}
          </Text>
          <Text variant="caption" color={colors.fgSecondary}>{' · '}</Text>
          <Text variant="caption" color={colors.fgSecondary}>
            {campaign.scheduleType.replace('_', ' ').toUpperCase()}
          </Text>
          <Text variant="caption" color={colors.fgSecondary}>{' · '}</Text>
          <Text
            variant="caption"
            color={campaign.status === 'scheduled' ? colors.coral : colors.fgSecondary}
          >
            {campaign.status.toUpperCase()}
          </Text>
        </View>

        <Divider />

        {/* ── Schedule card ─────────────────────────────────────────────── */}
        <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
          SCHEDULE
        </Text>
        <Card padding={spacing.md} style={styles.schedCard}>
          {rules.type === 'one_time' && (
            <>
              <Text variant="body">START: {formatISO(rules.startDate)}</Text>
              <Text variant="body" style={styles.schedLine}>END: {formatISO(rules.endDate)}</Text>
            </>
          )}
          {rules.type === 'recurring' && (
            <>
              <Text variant="body">
                DAYS:{' '}
                {rules.daysOfWeek
                  .slice()
                  .sort()
                  .map((d) => ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][d])
                  .join(', ')}
              </Text>
              {rules.startDate && (
                <Text variant="body" style={styles.schedLine}>START: {formatISO(rules.startDate)}</Text>
              )}
              {rules.endDate && (
                <Text variant="body" style={styles.schedLine}>END: {formatISO(rules.endDate)}</Text>
              )}
            </>
          )}
          {rules.type === 'rotating' && (
            <>
              <Text variant="body">INTERVAL: {rules.interval.toUpperCase()}</Text>
              <Text variant="body" style={styles.schedLine}>ITEMS: {rules.items.length}</Text>
              {rules.startDate && (
                <Text variant="body" style={styles.schedLine}>START: {formatISO(rules.startDate)}</Text>
              )}
            </>
          )}
          <Text variant="caption" color={colors.fgSecondary} style={styles.tz}>
            TZ: {campaign.timezone.toUpperCase()}
          </Text>
        </Card>

        <Divider />

        {/* ── Notice ────────────────────────────────────────────────────── */}
        {notice && (
          <Text variant="caption" color={colors.coral} style={styles.notice}>
            {notice}
          </Text>
        )}

        {/* ── Actions ───────────────────────────────────────────────────── */}
        <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
          ACTIONS
        </Text>
        <View style={styles.actions}>
          {campaign.status === 'scheduled' && (
            <Button
              label="ACTIVATE"
              mode="primary"
              fullWidth
              onPress={() => handleStatusChange('active')}
            />
          )}
          {campaign.status === 'active' && (
            <>
              <Button
                label="PAUSE"
                mode="ghost"
                fullWidth
                onPress={() => handleStatusChange('paused')}
              />
              <Button
                label="COMPLETE"
                mode="ghost"
                fullWidth
                onPress={() => handleStatusChange('completed')}
              />
            </>
          )}
          {campaign.status === 'paused' && (
            <Button
              label="RESUME"
              mode="primary"
              fullWidth
              onPress={() => handleStatusChange('active')}
            />
          )}
          <Button
            label="DELETE CAMPAIGN"
            mode="destructive"
            fullWidth
            onPress={handleDelete}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  title: {
    marginBottom: spacing.xs,
  },
  desc: {
    marginBottom: spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    paddingBottom: spacing.sm,
  },
  sectionLabel: {
    paddingVertical: spacing.sm,
  },
  schedCard: {
    gap: spacing.xs,
  },
  schedLine: {
    marginTop: spacing.xs,
  },
  tz: {
    marginTop: spacing.sm,
  },
  notice: {
    paddingVertical: spacing.sm,
  },
  actions: {
    gap: spacing.sm,
  },
});
