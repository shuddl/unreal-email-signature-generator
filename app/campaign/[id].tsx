import { useCallback, useEffect, useState } from 'react';
import { View, ScrollView, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCampaignStore } from '../../lib/stores/campaigns';
import { classifyRouteError, emitRouteEvent } from '../../lib/analytics/route-events';
import { Text, ScreenHeader, Card, Button, Divider } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';
import type { CampaignStatus } from '../../lib/types/campaign';

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function CampaignDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const campaigns = useCampaignStore((s) => s.campaigns);
  const isLoading = useCampaignStore((s) => s.isLoading);
  const error = useCampaignStore((s) => s.error);
  const loadCampaigns = useCampaignStore((s) => s.loadCampaigns);
  const updateStatus = useCampaignStore((s) => s.updateStatus);
  const deleteCampaign = useCampaignStore((s) => s.deleteCampaign);
  const [notice, setNotice] = useState<string | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const run = async () => {
      await loadCampaigns();
      if (isMounted) {
        setHasLoadedOnce(true);
      }
    };
    run();
    return () => {
      isMounted = false;
    };
  }, [loadCampaigns]);

  const campaign = campaigns.find((c) => c.id === id);

  useEffect(() => {
    if (!id) return;
    emitRouteEvent({ name: 'campaign_detail_view', route: '/campaign/[id]', entityId: id });
  }, [id]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 2500);
    return () => clearTimeout(timer);
  }, [notice]);

  const handleRetry = useCallback(async () => {
    await loadCampaigns();
    setHasLoadedOnce(true);
  }, [loadCampaigns]);

  const handleStatusChange = useCallback(
    async (status: CampaignStatus) => {
      if (!campaign || isUpdatingStatus || isDeleting) return;
      setIsUpdatingStatus(true);
      emitRouteEvent({
        name: 'campaign_status_submit',
        route: '/campaign/[id]',
        entityId: campaign.id,
      });
      await updateStatus(campaign.id, status);
      const latestError = useCampaignStore.getState().error;
      if (latestError) {
        emitRouteEvent({
          name: 'campaign_status_failure',
          route: '/campaign/[id]',
          entityId: campaign.id,
          errorCode: classifyRouteError(latestError),
        });
        setNotice(latestError.toUpperCase());
      } else {
        emitRouteEvent({
          name: 'campaign_status_success',
          route: '/campaign/[id]',
          entityId: campaign.id,
        });
        setNotice(`CAMPAIGN ${status.toUpperCase()}`);
      }
      setIsUpdatingStatus(false);
    },
    [campaign, isUpdatingStatus, isDeleting, updateStatus]
  );

  const handleDelete = useCallback(() => {
    if (!campaign || isUpdatingStatus || isDeleting) return;
    Alert.alert('Delete Campaign', `Delete "${campaign.name}"? This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setIsDeleting(true);
          await deleteCampaign(campaign.id);
          const latestError = useCampaignStore.getState().error;
          if (latestError) {
            setNotice(latestError.toUpperCase());
            setIsDeleting(false);
            return;
          }
          router.replace('/campaigns');
        },
      },
    ]);
  }, [campaign, isUpdatingStatus, isDeleting, deleteCampaign, router]);

  if (!id) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="CAMPAIGN" showBack={true} fallbackHref="/campaigns" />
        <View style={styles.centered}>
          <Text variant="body" color={colors.coral} style={styles.centerText}>
            INVALID CAMPAIGN ROUTE.
          </Text>
          <Button
            label="BACK TO CAMPAIGNS"
            mode="ghost"
            onPress={() => router.replace('/campaigns')}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (!hasLoadedOnce || (isLoading && !campaign)) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="CAMPAIGN" showBack={true} fallbackHref="/campaigns" />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.coral} />
        </View>
      </SafeAreaView>
    );
  }

  if (error && !campaign) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="CAMPAIGN" showBack={true} fallbackHref="/campaigns" />
        <View style={styles.centered}>
          <Text variant="body" color={colors.coral} style={styles.centerText}>
            {error.toUpperCase()}
          </Text>
          <Button label="RETRY" mode="ghost" onPress={handleRetry} />
        </View>
      </SafeAreaView>
    );
  }

  if (!campaign) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader title="CAMPAIGN" showBack={true} fallbackHref="/campaigns" />
        <View style={styles.centered}>
          <Text variant="body" color={colors.fgSecondary} style={styles.centerText}>
            CAMPAIGN NOT FOUND.
          </Text>
          <Button
            label="BACK TO CAMPAIGNS"
            mode="ghost"
            onPress={() => router.replace('/campaigns')}
          />
        </View>
      </SafeAreaView>
    );
  }

  const rules = campaign.scheduleRules;
  const actionDisabled = isUpdatingStatus || isDeleting;

  const formatISO = (iso?: string) =>
    iso
      ? new Date(iso)
          .toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
          })
          .toUpperCase()
      : '—';

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="CAMPAIGN" showBack={true} fallbackHref="/campaigns" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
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
          <Text variant="caption" color={colors.fgSecondary}>
            {' · '}
          </Text>
          <Text variant="caption" color={colors.fgSecondary}>
            {campaign.scheduleType.replace('_', ' ').toUpperCase()}
          </Text>
          <Text variant="caption" color={colors.fgSecondary}>
            {' · '}
          </Text>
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
              <Text variant="body" style={styles.schedLine}>
                END: {formatISO(rules.endDate)}
              </Text>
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
                <Text variant="body" style={styles.schedLine}>
                  START: {formatISO(rules.startDate)}
                </Text>
              )}
              {rules.endDate && (
                <Text variant="body" style={styles.schedLine}>
                  END: {formatISO(rules.endDate)}
                </Text>
              )}
            </>
          )}
          {rules.type === 'rotating' && (
            <>
              <Text variant="body">INTERVAL: {rules.interval.toUpperCase()}</Text>
              <Text variant="body" style={styles.schedLine}>
                ITEMS: {rules.items.length}
              </Text>
              {rules.startDate && (
                <Text variant="body" style={styles.schedLine}>
                  START: {formatISO(rules.startDate)}
                </Text>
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
              disabled={actionDisabled}
            />
          )}
          {campaign.status === 'active' && (
            <>
              <Button
                label="PAUSE"
                mode="ghost"
                fullWidth
                onPress={() => handleStatusChange('paused')}
                disabled={actionDisabled}
              />
              <Button
                label="COMPLETE"
                mode="ghost"
                fullWidth
                onPress={() => handleStatusChange('completed')}
                disabled={actionDisabled}
              />
            </>
          )}
          {campaign.status === 'paused' && (
            <Button
              label="RESUME"
              mode="primary"
              fullWidth
              onPress={() => handleStatusChange('active')}
              disabled={actionDisabled}
            />
          )}
          <Button
            label="DELETE CAMPAIGN"
            mode="destructive"
            fullWidth
            onPress={handleDelete}
            disabled={actionDisabled}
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
    padding: spacing.lg,
    gap: spacing.md,
  },
  centerText: {
    textAlign: 'center',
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
