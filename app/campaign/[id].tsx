import { useCallback, useEffect, useState } from 'react';
import { View, ScrollView, StyleSheet, Alert } from 'react-native';
import {
  Text,
  Card,
  Button,
  Chip,
  Appbar,
  ActivityIndicator,
  Snackbar,
  Divider,
  useTheme,
} from 'react-native-paper';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCampaignStore } from '../../lib/stores/campaigns';
import { spacing, borderRadius, theme as appTheme } from '../../lib/constants/theme';
import type { CampaignStatus } from '../../lib/types/campaign';

export default function CampaignDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { campaigns, loadCampaigns, updateStatus, deleteCampaign } = useCampaignStore();
  const [snackbar, setSnackbar] = useState<string | null>(null);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  const campaign = campaigns.find((c) => c.id === id);

  const handleStatusChange = useCallback(
    async (status: CampaignStatus) => {
      if (!campaign) return;
      await updateStatus(campaign.id, status);
      setSnackbar(`Campaign ${status}`);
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
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const rules = campaign.scheduleRules;

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title="Campaign Detail" />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="headlineSmall">{campaign.name}</Text>
        {campaign.description && (
          <Text variant="bodyMedium" style={styles.desc}>
            {campaign.description}
          </Text>
        )}

        <View style={styles.metaRow}>
          <Chip>{campaign.contentType}</Chip>
          <Chip>{campaign.scheduleType.replace('_', ' ')}</Chip>
          <Chip
            icon={
              campaign.status === 'active'
                ? 'check-circle'
                : campaign.status === 'paused'
                  ? 'pause-circle'
                  : 'clock-outline'
            }
          >
            {campaign.status}
          </Chip>
        </View>

        <Divider style={styles.divider} />

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Schedule
        </Text>
        <Card mode="outlined" style={styles.schedCard}>
          <Card.Content>
            {rules.type === 'one_time' && (
              <>
                <Text variant="bodySmall">Start: {rules.startDate}</Text>
                <Text variant="bodySmall">End: {rules.endDate}</Text>
              </>
            )}
            {rules.type === 'recurring' && (
              <>
                <Text variant="bodySmall">
                  Days:{' '}
                  {rules.daysOfWeek
                    .sort()
                    .map((d) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d])
                    .join(', ')}
                </Text>
                {rules.startDate && <Text variant="bodySmall">Start: {rules.startDate}</Text>}
                {rules.endDate && <Text variant="bodySmall">End: {rules.endDate}</Text>}
              </>
            )}
            {rules.type === 'rotating' && (
              <>
                <Text variant="bodySmall">Interval: {rules.interval}</Text>
                <Text variant="bodySmall">Items: {rules.items.length}</Text>
                {rules.startDate && <Text variant="bodySmall">Start: {rules.startDate}</Text>}
              </>
            )}
            <Text variant="bodySmall" style={styles.tz}>
              Timezone: {campaign.timezone}
            </Text>
          </Card.Content>
        </Card>

        <Divider style={styles.divider} />

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Actions
        </Text>
        <View style={styles.actions}>
          {campaign.status === 'scheduled' && (
            <Button
              mode="contained"
              onPress={() => handleStatusChange('active')}
              style={styles.actionBtn}
            >
              Activate
            </Button>
          )}
          {campaign.status === 'active' && (
            <>
              <Button
                mode="outlined"
                onPress={() => handleStatusChange('paused')}
                style={styles.actionBtn}
              >
                Pause
              </Button>
              <Button
                mode="outlined"
                onPress={() => handleStatusChange('completed')}
                style={styles.actionBtn}
              >
                Complete
              </Button>
            </>
          )}
          {campaign.status === 'paused' && (
            <Button
              mode="contained"
              onPress={() => handleStatusChange('active')}
              style={styles.actionBtn}
            >
              Resume
            </Button>
          )}
          <Button
            mode="outlined"
            onPress={handleDelete}
            textColor={theme.colors.error}
            style={styles.actionBtn}
          >
            Delete
          </Button>
        </View>
      </ScrollView>

      <Snackbar visible={!!snackbar} onDismiss={() => setSnackbar(null)} duration={3000}>
        {snackbar}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },
  desc: { color: appTheme.colors.textSecondary, marginTop: spacing.xs },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.md },
  divider: { marginVertical: spacing.md },
  sectionTitle: { marginBottom: spacing.sm },
  schedCard: { borderRadius: borderRadius.md },
  tz: { marginTop: spacing.sm, color: appTheme.colors.textSecondary },
  actions: { gap: spacing.sm },
  actionBtn: { borderRadius: borderRadius.md },
});
