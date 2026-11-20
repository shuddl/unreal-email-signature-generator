import { useCallback, useEffect, useMemo, useState } from 'react';
import { View, FlatList, StyleSheet, Alert, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAutomationStore } from '../../lib/stores/automations';
import {
  AUTOMATION_RULES,
  SELECTABLE_AUTOMATION_RULES,
  type AutomationRuleRecord,
} from '../../lib/types/automation';
import { emitRouteEvent } from '../../lib/analytics/route-events';
import { Text, ScreenHeader, Card, Divider, Button } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';

function Toggle({ value, onToggle }: { value: boolean; onToggle: () => void }) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      style={styles.toggleOuter}
    >
      <View style={[styles.toggleThumb, value ? styles.toggleThumbOn : styles.toggleThumbOff]} />
    </Pressable>
  );
}

function RouteStatePanel({
  eyebrow,
  title,
  body,
  actionLabel,
  onAction,
}: {
  eyebrow: string;
  title: string;
  body: string;
  actionLabel: string;
  onAction: () => void;
}) {
  return (
    <View style={styles.routeState}>
      <View style={styles.routeStateBadge}>
        <Text variant="caption" color={colors.coral}>
          {eyebrow}
        </Text>
      </View>
      <Text variant="headline" style={styles.routeStateTitle}>
        {title}
      </Text>
      <Text variant="body" color={colors.fgSecondary} style={styles.routeStateBody}>
        {body}
      </Text>
      <View style={styles.routeStateActionWrap}>
        <Button label={actionLabel} onPress={onAction} mode="primary" />
      </View>
    </View>
  );
}

function AutomationCard({
  item,
  onToggle,
  onDelete,
}: {
  item: AutomationRuleRecord;
  onToggle: (id: string, isActive: boolean) => void;
  onDelete: (id: string, label: string) => void;
}) {
  const meta = AUTOMATION_RULES.find((rule) => rule.type === item.ruleType);
  const label = meta?.label ?? item.ruleType;
  const description = meta?.description ?? '';

  return (
    <Card padding={spacing.md} style={styles.ruleCard}>
      <View style={styles.cardHeader}>
        <View style={styles.cardText}>
          <Text variant="caption" color={colors.coral} style={styles.triggerLabel}>
            {item.ruleType.replace(/_/g, ' ').toUpperCase()}
          </Text>
          <Text variant="title" style={styles.ruleName}>
            {label.toUpperCase()}
          </Text>
          <Text variant="body" color={colors.fgSecondary}>
            {description}
          </Text>
        </View>
        <Toggle value={item.isActive} onToggle={() => onToggle(item.id, item.isActive)} />
      </View>

      {item.lastTriggeredAt && (
        <Text variant="caption" color={colors.fgSecondary} style={styles.lastTriggered}>
          LAST RUN:{' '}
          {new Date(item.lastTriggeredAt)
            .toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })
            .toUpperCase()}
        </Text>
      )}

      <Divider />

      <Button label="REMOVE" mode="destructive" onPress={() => onDelete(item.id, label)} />
    </Card>
  );
}

export default function AutomationsScreen() {
  const { rules, isLoading, error, loadRules, createRule, toggleRule, deleteRule, evaluateRules } =
    useAutomationStore();
  const [evaluating, setEvaluating] = useState(false);

  useEffect(() => {
    emitRouteEvent({ name: 'automations_view', route: '/automations' });
    loadRules();
  }, [loadRules]);

  const handleToggle = useCallback(
    (id: string, currentActive: boolean) => {
      void toggleRule(id, !currentActive);
    },
    [toggleRule]
  );

  const handleDelete = useCallback(
    (id: string, label: string) => {
      Alert.alert('Delete Rule', `Remove "${label}"?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => void deleteRule(id) },
      ]);
    },
    [deleteRule]
  );

  const handleAddRule = useCallback(
    (ruleType: string) => {
      void (async () => {
        try {
          await createRule({ ruleType: ruleType as AutomationRuleRecord['ruleType'] });
        } catch {
          // Store error state already drives the route-level recovery UI.
        }
      })();
    },
    [createRule]
  );

  const handleEvaluate = useCallback(async () => {
    setEvaluating(true);
    await evaluateRules();
    setEvaluating(false);
  }, [evaluateRules]);

  const activeRuleTypes = rules.map((rule) => rule.ruleType);
  const availableRules = useMemo(
    () => SELECTABLE_AUTOMATION_RULES.filter((rule) => !activeRuleTypes.includes(rule.type)),
    [activeRuleTypes]
  );
  const suggestedRule = availableRules[0] ?? null;

  if (isLoading && rules.length === 0) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader
          title="AUTOMATIONS"
          showBack
          fallbackHref="/command"
          action={{ label: 'NEW', onPress: () => {} }}
        />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.coral} />
          <Text variant="caption" color={colors.fgSecondary}>
            LOADING AUTOMATIONS...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error && rules.length === 0) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader
          title="AUTOMATIONS"
          showBack
          fallbackHref="/command"
          action={{ label: evaluating ? '...' : 'RUN', onPress: handleEvaluate }}
        />
        <RouteStatePanel
          eyebrow="Load issue"
          title="Automations failed to load"
          body="We could not restore your automation rules. Retry to reload saved rules, toggles, and evaluation controls."
          actionLabel="RETRY AUTOMATIONS"
          onAction={() => {
            void loadRules();
          }}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title="AUTOMATIONS"
        showBack
        fallbackHref="/command"
        action={{
          label: evaluating ? '...' : 'RUN',
          onPress: handleEvaluate,
        }}
      />
      <FlatList
        data={rules}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          availableRules.length > 0 ? (
            <View style={styles.addSection}>
              <Text variant="caption" color={colors.fgSecondary} style={styles.addLabel}>
                ADD RULE
              </Text>
              <View style={styles.addRulesRow}>
                {availableRules.map((rule, index) => (
                  <View key={rule.type} style={styles.addRuleItem}>
                    {index > 0 && (
                      <Text variant="body" color={colors.fgSecondary}>
                        {' · '}
                      </Text>
                    )}
                    <Pressable
                      onPress={() => handleAddRule(rule.type)}
                      accessibilityRole="button"
                      accessibilityLabel={`Add ${rule.label} automation`}
                    >
                      <Text variant="body" color={colors.fg}>
                        {rule.label.toUpperCase()}
                      </Text>
                    </Pressable>
                  </View>
                ))}
              </View>
              <Divider />
            </View>
          ) : null
        }
        ListEmptyComponent={
          suggestedRule ? (
            <RouteStatePanel
              eyebrow="No rules yet"
              title="No automation rules yet"
              body="Start with the highest-value rule first, then layer in more triggers once the first automation is running cleanly."
              actionLabel={`ADD ${suggestedRule.label.toUpperCase()}`}
              onAction={() => handleAddRule(suggestedRule.type)}
            />
          ) : (
            <RouteStatePanel
              eyebrow="All set"
              title="Automation catalog is fully configured"
              body="Every available automation rule is already in place. Run the evaluation pass to verify the current set."
              actionLabel="RUN AUTOMATIONS"
              onAction={() => {
                void handleEvaluate();
              }}
            />
          )
        }
        renderItem={({ item }) => (
          <AutomationCard item={item} onToggle={handleToggle} onDelete={handleDelete} />
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />

      {error && rules.length > 0 ? (
        <View style={styles.errorBanner}>
          <Text variant="caption" color={colors.bg}>
            {error.toUpperCase()}
          </Text>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  routeState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  routeStateBadge: {
    borderRadius: 999,
    backgroundColor: colors.coralMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  routeStateTitle: {
    textAlign: 'center',
  },
  routeStateBody: {
    textAlign: 'center',
    maxWidth: 320,
  },
  routeStateActionWrap: {
    marginTop: spacing.sm,
    width: '100%',
  },
  list: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  addSection: {
    marginBottom: spacing.md,
  },
  addLabel: {
    marginBottom: spacing.sm,
  },
  addRulesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  addRuleItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ruleCard: {
    gap: spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  cardText: {
    flex: 1,
    gap: spacing.xs,
  },
  triggerLabel: {
    marginBottom: spacing.xs,
  },
  ruleName: {
    marginBottom: spacing.xs,
  },
  lastTriggered: {
    marginTop: spacing.xs,
  },
  toggleOuter: {
    width: 44,
    height: 24,
    borderWidth: 0.5,
    borderColor: colors.border,
    justifyContent: 'center',
    flexShrink: 0,
  },
  toggleThumb: {
    width: 20,
    height: 20,
  },
  toggleThumbOff: {
    backgroundColor: colors.fgSecondary,
    alignSelf: 'flex-start',
    marginLeft: 2,
  },
  toggleThumbOn: {
    backgroundColor: colors.coral,
    alignSelf: 'flex-end',
    marginRight: 2,
  },
  separator: {
    height: spacing.sm,
  },
  errorBanner: {
    position: 'absolute',
    bottom: spacing.xl,
    alignSelf: 'center',
    backgroundColor: colors.fg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
});
