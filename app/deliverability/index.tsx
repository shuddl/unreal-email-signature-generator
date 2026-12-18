import { useCallback, useMemo, useState } from 'react';
import { View, ScrollView, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDeliverabilityStore } from '../../lib/stores/deliverability';
import { computeDeliverabilityScore } from '../../lib/deliverability/score';
import { buildRampPlan } from '../../lib/deliverability/ramp';
import { ScreenHeader, Text, Button, Input, Divider, Card, StatusBanner } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';
import { emitRouteEvent } from '../../lib/analytics/route-events';

const GRADE_COLORS: Record<string, string> = {
  A: colors.success,
  B: colors.success,
  C: colors.warning,
  D: colors.coral,
  F: colors.coral,
};

function CheckRow({ label, ok, detail }: { label: string; ok: boolean; detail: string }) {
  return (
    <View style={styles.checkRow}>
      <Text variant="title" color={ok ? colors.success : colors.coral}>
        {ok ? 'PASS' : 'FAIL'}
      </Text>
      <View style={styles.checkText}>
        <Text variant="title" color={colors.fg}>
          {label}
        </Text>
        <Text variant="caption" color={colors.fgSecondary}>
          {detail}
        </Text>
      </View>
    </View>
  );
}

export default function DeliverabilityScreen() {
  const { report, isLoading, error, runCheck } = useDeliverabilityStore();
  const [domain, setDomain] = useState('');
  const [volumeInput, setVolumeInput] = useState('200');
  const [showRamp, setShowRamp] = useState(false);

  const score = useMemo(() => (report ? computeDeliverabilityScore(report) : null), [report]);

  const rampPlan = useMemo(() => {
    const target = parseInt(volumeInput, 10);
    if (!Number.isFinite(target) || target <= 0) return null;
    // Domain age is unknown client-side; assume a young domain so the
    // plan errs conservative.
    return buildRampPlan({ targetDailyVolume: target, domainAgeDays: 0 });
  }, [volumeInput]);

  const handleCheck = useCallback(() => {
    const value = domain.trim();
    if (!value) return;
    emitRouteEvent({ name: 'deliverability_check', route: '/deliverability' });
    void runCheck(value);
  }, [domain, runCheck]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <ScreenHeader title="DELIVERABILITY" showBack fallbackHref="/command" size="compact" />
        <Divider />

        <Text variant="body" color={colors.fgSecondary} style={styles.intro}>
          Check whether your sending domain is set up so your signature-bearing email actually
          lands in the inbox: SPF, DKIM, DMARC, MX, and BIMI.
        </Text>

        <View style={styles.form}>
          <Input
            label="SENDING DOMAIN"
            value={domain}
            onChangeText={setDomain}
            placeholder="company.com"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            editable={!isLoading}
          />
          <Button
            label={isLoading ? 'CHECKING DNS...' : 'RUN CHECK'}
            mode="primary"
            onPress={handleCheck}
            disabled={isLoading || !domain.trim()}
          />
          {isLoading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color={colors.coral} />
              <Text variant="caption" color={colors.fgSecondary}>
                QUERYING SPF, DKIM, DMARC, MX, BIMI...
              </Text>
            </View>
          ) : null}
        </View>

        {error ? (
          <StatusBanner
            variant="error"
            eyebrow="Check failed"
            title="Could not complete the deliverability check"
            body={error}
          />
        ) : null}

        {report && score ? (
          <>
            <Divider />
            <View style={styles.scoreRow}>
              <Text
                style={[styles.grade, { color: GRADE_COLORS[score.grade] ?? colors.fg }]}
                accessibilityLabel={`Deliverability grade ${score.grade}, score ${score.score} out of 100`}
              >
                {score.grade}
              </Text>
              <View style={styles.scoreMeta}>
                <Text variant="headline" color={colors.fg}>
                  {score.score}/100
                </Text>
                <Text variant="caption" color={colors.fgSecondary}>
                  {report.domain.toUpperCase()} · CHECKED{' '}
                  {new Date(report.checkedAt).toLocaleTimeString()}
                </Text>
              </View>
            </View>

            <View style={styles.checks}>
              <CheckRow
                label="MX"
                ok={report.mx.found}
                detail={
                  report.mx.found ? report.mx.hosts.slice(0, 2).join(', ') : 'No mail exchanger records'
                }
              />
              <CheckRow
                label="SPF"
                ok={report.spf.found && !report.spf.multipleRecords}
                detail={report.spf.record ?? 'No v=spf1 TXT record'}
              />
              <CheckRow
                label="DKIM"
                ok={report.dkim.found}
                detail={
                  report.dkim.found
                    ? `Selector: ${report.dkim.selectors.join(', ')}`
                    : 'No DKIM key on common selectors'
                }
              />
              <CheckRow
                label="DMARC"
                ok={report.dmarc.found}
                detail={report.dmarc.record ?? 'No _dmarc TXT record'}
              />
              <CheckRow
                label="BIMI"
                ok={report.bimi.found}
                detail={report.bimi.found ? 'Brand logo record present' : 'Optional — logo in inbox'}
              />
            </View>

            {score.recommendations.length > 0 ? (
              <>
                <Divider />
                <Text variant="title" color={colors.fg} style={styles.sectionTitle}>
                  FIX LIST
                </Text>
                {score.recommendations.map((rec, i) => (
                  <Card key={i} padding={spacing.md} style={styles.recCard}>
                    <Text
                      variant="caption"
                      color={rec.severity === 'critical' ? colors.coral : colors.warning}
                    >
                      {rec.severity.toUpperCase()}
                    </Text>
                    <Text variant="title" color={colors.fg}>
                      {rec.title}
                    </Text>
                    <Text variant="body" color={colors.fgSecondary}>
                      {rec.detail}
                    </Text>
                  </Card>
                ))}
              </>
            ) : null}
          </>
        ) : null}

        <Divider />
        <Text variant="title" color={colors.fg} style={styles.sectionTitle}>
          SEND-VOLUME RAMP PLAN
        </Text>
        <Text variant="body" color={colors.fgSecondary} style={styles.intro}>
          New domain or mailbox? Build reputation with a gradual ramp of real mail. We don&apos;t
          offer fake-engagement warm-up networks — they violate Gmail and Outlook terms and get
          domains blacklisted.
        </Text>
        <View style={styles.form}>
          <Input
            label="TARGET EMAILS / DAY"
            value={volumeInput}
            onChangeText={setVolumeInput}
            keyboardType="number-pad"
          />
          <Button
            label={showRamp ? 'HIDE PLAN' : 'GENERATE PLAN'}
            mode="secondary"
            onPress={() => setShowRamp((v) => !v)}
            disabled={!rampPlan}
          />
        </View>

        {showRamp && rampPlan ? (
          <View style={styles.ramp}>
            {rampPlan.weeks.map((w) => (
              <View key={w.week} style={styles.rampRow}>
                <Text variant="title" color={colors.coral} style={styles.rampWeek}>
                  W{w.week}
                </Text>
                <View style={styles.checkText}>
                  <Text variant="title" color={colors.fg}>
                    {w.dailyTarget} emails/day
                  </Text>
                  <Text variant="caption" color={colors.fgSecondary}>
                    {w.guidance}
                  </Text>
                </View>
              </View>
            ))}
            {rampPlan.notes.map((note, i) => (
              <Text key={i} variant="caption" color={colors.fgSecondary} style={styles.note}>
                — {note}
              </Text>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  content: { paddingBottom: spacing.xxl },
  intro: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  form: { paddingHorizontal: spacing.lg, gap: spacing.sm, paddingBottom: spacing.md },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  grade: { fontFamily: 'Syne_800ExtraBold', fontSize: 64, lineHeight: 68 },
  scoreMeta: { gap: spacing.xs },
  checks: { paddingHorizontal: spacing.lg, gap: spacing.md, paddingBottom: spacing.md },
  checkRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  checkText: { flex: 1, gap: spacing.xs },
  sectionTitle: { paddingHorizontal: spacing.lg, paddingTop: spacing.md },
  recCard: { marginHorizontal: spacing.lg, marginTop: spacing.sm, gap: spacing.xs },
  ramp: { paddingHorizontal: spacing.lg, gap: spacing.md, paddingTop: spacing.sm },
  rampRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  rampWeek: { width: 40 },
  note: { paddingTop: spacing.xs },
});
