import { useState, useCallback } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Text, TextInput, Button, Chip, Appbar, Snackbar, useTheme } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useCampaignStore } from '../../lib/stores/campaigns';
import {
  CONTENT_TYPES,
  SCHEDULE_TYPES,
  type ContentType,
  type ScheduleType,
  type ScheduleRules,
} from '../../lib/types/campaign';
import { spacing, borderRadius } from '../../lib/constants/theme';

export default function CampaignCreateScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { createCampaign } = useCampaignStore();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [contentType, setContentType] = useState<ContentType>('banner');
  const [scheduleType, setScheduleType] = useState<ScheduleType>('one_time');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([1, 2, 3, 4, 5]); // Mon-Fri
  const [error, setError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const toggleDay = useCallback((day: number) => {
    setDaysOfWeek((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  }, []);

  const buildScheduleRules = (): ScheduleRules => {
    switch (scheduleType) {
      case 'one_time':
        return {
          type: 'one_time',
          startDate: startDate || new Date().toISOString(),
          endDate: endDate || new Date(Date.now() + 7 * 86400000).toISOString(),
        };
      case 'recurring':
        return {
          type: 'recurring',
          daysOfWeek,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
        };
      case 'rotating':
        return {
          type: 'rotating',
          interval: 'weekly',
          items: [],
          startDate: startDate || undefined,
        };
    }
  };

  const handleCreate = useCallback(async () => {
    if (!name.trim()) return;
    setIsCreating(true);
    setError(null);

    try {
      const id = await createCampaign({
        name: name.trim(),
        description: description.trim() || undefined,
        contentType,
        contentConfig: {},
        scheduleType,
        scheduleRules: buildScheduleRules(),
      });
      router.replace(`/campaign/${id}`);
    } catch (err: any) {
      setError(err.message ?? 'Failed to create campaign');
    } finally {
      setIsCreating(false);
    }
  }, [
    name,
    description,
    contentType,
    scheduleType,
    startDate,
    endDate,
    daysOfWeek,
    createCampaign,
    router,
  ]);

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title="Create Campaign" />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="titleMedium" style={styles.sectionTitle}>
          Campaign Name
        </Text>
        <TextInput
          mode="outlined"
          placeholder="e.g., Holiday Sale 2026"
          value={name}
          onChangeText={setName}
          maxLength={100}
          style={styles.input}
        />

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Description (optional)
        </Text>
        <TextInput
          mode="outlined"
          placeholder="What is this campaign about?"
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={2}
          style={styles.input}
        />

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Content Type
        </Text>
        <View style={styles.chipRow}>
          {CONTENT_TYPES.map((ct) => (
            <Chip
              key={ct.value}
              selected={contentType === ct.value}
              onPress={() => setContentType(ct.value)}
              style={styles.chip}
            >
              {ct.label}
            </Chip>
          ))}
        </View>

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Schedule Type
        </Text>
        <View style={styles.chipRow}>
          {SCHEDULE_TYPES.map((st) => (
            <Chip
              key={st.value}
              selected={scheduleType === st.value}
              onPress={() => setScheduleType(st.value)}
              style={styles.chip}
            >
              {st.label}
            </Chip>
          ))}
        </View>
        <Text variant="bodySmall" style={styles.scheduleHint}>
          {SCHEDULE_TYPES.find((s) => s.value === scheduleType)?.description}
        </Text>

        {/* Date inputs for one-time and recurring */}
        {(scheduleType === 'one_time' || scheduleType === 'recurring') && (
          <>
            <Text variant="titleMedium" style={styles.sectionTitle}>
              Start Date (ISO)
            </Text>
            <TextInput
              mode="outlined"
              placeholder="2026-03-15T00:00:00Z"
              value={startDate}
              onChangeText={setStartDate}
              autoCapitalize="none"
              style={styles.input}
            />

            <Text variant="titleMedium" style={styles.sectionTitle}>
              End Date (ISO)
            </Text>
            <TextInput
              mode="outlined"
              placeholder="2026-03-31T23:59:59Z"
              value={endDate}
              onChangeText={setEndDate}
              autoCapitalize="none"
              style={styles.input}
            />
          </>
        )}

        {/* Day of week selector for recurring */}
        {scheduleType === 'recurring' && (
          <>
            <Text variant="titleMedium" style={styles.sectionTitle}>
              Active Days
            </Text>
            <View style={styles.chipRow}>
              {DAY_LABELS.map((label, i) => (
                <Chip
                  key={i}
                  selected={daysOfWeek.includes(i)}
                  onPress={() => toggleDay(i)}
                  style={styles.chip}
                >
                  {label}
                </Chip>
              ))}
            </View>
          </>
        )}

        <Button
          mode="contained"
          onPress={handleCreate}
          disabled={!name.trim() || isCreating}
          loading={isCreating}
          style={styles.createBtn}
          contentStyle={styles.createBtnContent}
        >
          {isCreating ? 'Creating...' : 'Create Campaign'}
        </Button>
      </ScrollView>

      <Snackbar visible={!!error} onDismiss={() => setError(null)} duration={4000}>
        {error}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },
  sectionTitle: { marginTop: spacing.md, marginBottom: spacing.sm },
  input: { marginBottom: 0 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { marginBottom: spacing.xs },
  scheduleHint: { color: '#64748B', marginTop: spacing.xs },
  createBtn: { marginTop: spacing.lg, borderRadius: borderRadius.md },
  createBtnContent: { paddingVertical: spacing.xs },
});
