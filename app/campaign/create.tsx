import { useState, useCallback, useEffect } from 'react';
import { View, ScrollView, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { useCampaignStore } from '../../lib/stores/campaigns';
import { classifyRouteError, emitRouteEvent } from '../../lib/analytics/route-events';
import {
  CONTENT_TYPES,
  SCHEDULE_TYPES,
  type ContentType,
  type ScheduleType,
  type ScheduleRules,
} from '../../lib/types/campaign';
import { Text, ScreenHeader, Input, Button, Divider } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';

// ─── Inline option selector ───────────────────────────────────────────────────

function OptionRow<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.optionSection}>
      <Text variant="caption" color={colors.fgSecondary} style={styles.optionLabel}>
        {label}
      </Text>
      <View style={styles.optionRow}>
        {options.map((opt, i) => (
          <View key={opt.value} style={styles.optionItem}>
            {i > 0 && (
              <Text variant="body" color={colors.fgSecondary}>
                {' · '}
              </Text>
            )}
            <Pressable
              onPress={() => onChange(opt.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: value === opt.value }}
            >
              <Text variant="body" color={value === opt.value ? colors.fg : colors.fgSecondary}>
                {opt.label.toUpperCase()}
              </Text>
            </Pressable>
          </View>
        ))}
      </View>
    </View>
  );
}

// ─── Date field ───────────────────────────────────────────────────────────────

function DateField({
  label,
  date,
  show,
  onToggle,
  onChange,
  minimumDate,
}: {
  label: string;
  date: Date;
  show: boolean;
  onToggle: () => void;
  onChange: (_event: DateTimePickerEvent, date?: Date) => void;
  minimumDate?: Date;
}) {
  const formatted = date
    .toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
    .toUpperCase();

  return (
    <View style={styles.dateSection}>
      <Text variant="caption" color={colors.fgSecondary} style={styles.optionLabel}>
        {label}
      </Text>
      <Pressable onPress={onToggle} style={styles.dateField} accessibilityRole="button">
        <Text variant="body">{formatted}</Text>
        <Text variant="caption" color={colors.fgSecondary}>
          {show ? 'CLOSE' : 'CHANGE'}
        </Text>
      </Pressable>
      {show && (
        <DateTimePicker
          value={date}
          mode="datetime"
          display="spinner"
          onChange={onChange}
          minimumDate={minimumDate}
        />
      )}
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

const DAY_LABELS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

export default function CampaignCreateScreen() {
  const router = useRouter();
  const { createCampaign } = useCampaignStore();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [contentType, setContentType] = useState<ContentType>('banner');
  const [scheduleType, setScheduleType] = useState<ScheduleType>('one_time');
  const [startDate, setStartDate] = useState<Date>(new Date());
  const [endDate, setEndDate] = useState<Date>(new Date(Date.now() + 14 * 24 * 60 * 60 * 1000));
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([1, 2, 3, 4, 5]);
  const [error, setError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    emitRouteEvent({ name: 'campaign_create_view', route: '/campaign/create' });
  }, []);

  const toggleDay = useCallback((day: number) => {
    setDaysOfWeek((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  }, []);

  const onStartDateChange = useCallback((_event: DateTimePickerEvent, date?: Date) => {
    if (date) setStartDate(date);
  }, []);

  const onEndDateChange = useCallback((_event: DateTimePickerEvent, date?: Date) => {
    if (date) setEndDate(date);
  }, []);

  const buildScheduleRules = useCallback((): ScheduleRules => {
    switch (scheduleType) {
      case 'one_time':
        return {
          type: 'one_time',
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
        };
      case 'recurring':
        return {
          type: 'recurring',
          daysOfWeek,
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
        };
      case 'rotating':
        return {
          type: 'rotating',
          interval: 'weekly',
          items: [],
          startDate: startDate.toISOString(),
        };
    }
  }, [scheduleType, startDate, endDate, daysOfWeek]);

  const validateCreate = useCallback((): string | null => {
    if (!name.trim()) {
      return 'NAME IS REQUIRED.';
    }

    if ((scheduleType === 'one_time' || scheduleType === 'recurring') && endDate <= startDate) {
      return 'END DATE MUST BE AFTER START DATE.';
    }

    if (scheduleType === 'recurring' && daysOfWeek.length === 0) {
      return 'SELECT AT LEAST ONE ACTIVE DAY.';
    }

    return null;
  }, [name, scheduleType, startDate, endDate, daysOfWeek]);

  const handleCreate = useCallback(async () => {
    const validationError = validateCreate();
    if (validationError) {
      setError(validationError);
      emitRouteEvent({
        name: 'campaign_create_failure',
        route: '/campaign/create',
        errorCode: 'validation',
      });
      return;
    }

    setIsCreating(true);
    setError(null);
    emitRouteEvent({ name: 'campaign_create_submit', route: '/campaign/create' });
    try {
      const id = await createCampaign({
        name: name.trim(),
        description: description.trim() || undefined,
        contentType,
        contentConfig: {},
        scheduleType,
        scheduleRules: buildScheduleRules(),
      });
      emitRouteEvent({ name: 'campaign_create_success', route: '/campaign/create', entityId: id });
      router.replace(`/campaign/${id}`);
    } catch (err: any) {
      const message = err?.message ?? 'FAILED TO CREATE CAMPAIGN';
      emitRouteEvent({
        name: 'campaign_create_failure',
        route: '/campaign/create',
        errorCode: classifyRouteError(message),
      });
      setError(message.toUpperCase());
    } finally {
      setIsCreating(false);
    }
  }, [
    validateCreate,
    name,
    description,
    contentType,
    scheduleType,
    buildScheduleRules,
    createCampaign,
    router,
  ]);

  const submitDisabled = isCreating || validateCreate() !== null;

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader title="NEW CAMPAIGN" showBack={true} fallbackHref="/campaigns" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── Name ──────────────────────────────────────────────────────── */}
        <Input
          label="CAMPAIGN NAME"
          value={name}
          onChangeText={setName}
          placeholder="e.g., HOLIDAY SALE 2026"
          maxLength={100}
          returnKeyType="next"
        />

        <View style={styles.gap} />

        {/* ── Description ───────────────────────────────────────────────── */}
        <Input
          label="DESCRIPTION (OPTIONAL)"
          value={description}
          onChangeText={setDescription}
          placeholder="What is this campaign about?"
          multiline
          numberOfLines={2}
          returnKeyType="done"
        />

        <Divider />

        {/* ── Content type ──────────────────────────────────────────────── */}
        <OptionRow
          label="CONTENT TYPE"
          options={CONTENT_TYPES.map((ct) => ({ value: ct.value, label: ct.label }))}
          value={contentType}
          onChange={setContentType}
        />

        <Divider />

        {/* ── Schedule type ─────────────────────────────────────────────── */}
        <OptionRow
          label="SCHEDULE TYPE"
          options={SCHEDULE_TYPES.map((st) => ({ value: st.value, label: st.label }))}
          value={scheduleType}
          onChange={setScheduleType}
        />

        {/* Schedule hint */}
        <Text variant="caption" color={colors.fgSecondary} style={styles.hint}>
          {SCHEDULE_TYPES.find((s) => s.value === scheduleType)?.description?.toUpperCase() ?? ''}
        </Text>

        {/* ── Date pickers ──────────────────────────────────────────────── */}
        {(scheduleType === 'one_time' || scheduleType === 'recurring') && (
          <>
            <Divider />
            <DateField
              label="SEND DATE"
              date={startDate}
              show={showStartPicker}
              onToggle={() => setShowStartPicker((v) => !v)}
              onChange={onStartDateChange}
              minimumDate={new Date()}
            />
            <DateField
              label="END DATE"
              date={endDate}
              show={showEndPicker}
              onToggle={() => setShowEndPicker((v) => !v)}
              onChange={onEndDateChange}
              minimumDate={startDate}
            />
          </>
        )}

        {/* ── Active days (recurring only) ──────────────────────────────── */}
        {scheduleType === 'recurring' && (
          <>
            <Divider />
            <Text variant="caption" color={colors.fgSecondary} style={styles.optionLabel}>
              ACTIVE DAYS
            </Text>
            <View style={styles.daysRow}>
              {DAY_LABELS.map((label, i) => (
                <Pressable
                  key={i}
                  onPress={() => toggleDay(i)}
                  style={[styles.dayBtn, daysOfWeek.includes(i) && styles.dayBtnActive]}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: daysOfWeek.includes(i) }}
                >
                  <Text
                    variant="caption"
                    color={daysOfWeek.includes(i) ? colors.coral : colors.fgSecondary}
                  >
                    {label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        )}

        <Divider />

        {/* ── Error ─────────────────────────────────────────────────────── */}
        {error && (
          <Text variant="caption" color={colors.coral} style={styles.error}>
            {error}
          </Text>
        )}

        {/* ── Submit ────────────────────────────────────────────────────── */}
        <View style={styles.submitRow}>
          {isCreating ? (
            <ActivityIndicator color={colors.coral} />
          ) : (
            <Button
              label="SCHEDULE CAMPAIGN"
              mode="primary"
              fullWidth
              onPress={handleCreate}
              disabled={submitDisabled}
            />
          )}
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
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  gap: {
    height: spacing.md,
  },
  optionSection: {
    paddingVertical: spacing.sm,
  },
  optionLabel: {
    marginBottom: spacing.sm,
  },
  optionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dateSection: {
    paddingVertical: spacing.sm,
  },
  dateField: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  hint: {
    paddingHorizontal: 0,
    paddingBottom: spacing.sm,
  },
  daysRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
  },
  dayBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  dayBtnActive: {
    borderColor: colors.coral,
  },
  error: {
    marginBottom: spacing.sm,
  },
  submitRow: {
    paddingTop: spacing.sm,
  },
});
