import { useCallback, useEffect, useState } from 'react';
import { View, FlatList, StyleSheet, Alert, Pressable, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAutomationStore } from '../../lib/stores/automations';
import { AUTOMATION_RULES, type AutomationRuleRecord } from '../../lib/types/automation';
import {
  Text,
  ScreenHeader,
  Card,
  Divider,
  EmptyState,
  Button,
} from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';

// ─── Custom toggle ────────────────────────────────────────────────────────────

function Toggle({ value, onToggle }: { value: boolean; onToggle: () => void }) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      style={styles.toggleOuter}
    >
      <View
        style={[
          styles.toggleThumb,
          value ? styles.toggleThumbOn : styles.toggleThumbOff,
        ]}
      />
    </Pressable>
  );
}

// ─── Automation card ──────────────────────────────────────────────────────────

function AutomationCard({
  item,
  onToggle,
  onDelete,
}: {
  item: AutomationRuleRecord;
  onToggle: (id: string, isActive: boolean) => void;
  onDelete: (id: string, label: string) => void;
}) {
  const meta = AUTOMATION_RULES.find((r) => r.type === item.ruleType);
  const label = meta?.label ?? item.ruleType;
  const description = meta?.description ?? '';

  return (
    <Card padding={spacing.md} style={styles.ruleCard}>
      <View style={styles.cardHeader}>
        <View style={styles.cardText}>
          <Text variant="caption" color={colors.coral} style={styles.triggerLabel}>
            {item.ruleType.replace(/_/g, ' ').toUpperCase()}
          </Text>
          <Text variant="title" style={styles.ruleName}>{label.toUpperCase()}</Text>
          <Text variant="body" color={colors.fgSecondary}>{description}</Text>
        </View>
        <Toggle
          value={item.isActive}
          onToggle={() => onToggle(item.id, item.isActive)}
        />
      </View>

      {item.lastTriggeredAt && (
        <Text variant="caption" color={colors.fgSecondary} style={styles.lastTriggered}>
          LAST RUN:{' '}
          {new Date(item.lastTriggeredAt).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          }).toUpperCase()}
        </Text>
      )}

      <Divider />

      <Button
        label="REMOVE"
        mode="destructive"
        onPress={() => onDelete(item.id, label)}
      />
    </Card>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AutomationsScreen() {
  const { rules, isLoading, error, loadRules, createRule, toggleRule, deleteRule, evaluateRules } =
    useAutomationStore();
  const [evaluating, setEvaluating] = useState(false);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const handleToggle = useCallback(
    (id: string, currentActive: boolean) => {
      toggleRule(id, !currentActive);
    },
    [toggleRule]
  );

  const handleDelete = useCallback(
    (id: string, label: string) => {
      Alert.alert('Delete Rule', `Remove "${label}"?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteRule(id) },
      ]);
    },
    [deleteRule]
  );

  const handleAddRule = useCallback(
    (ruleType: string) => {
      createRule({ ruleType: ruleType as AutomationRuleRecord['ruleType'] });
    },
    [createRule]
  );

  const handleEvaluate = useCallback(async () => {
    setEvaluating(true);
    await evaluateRules();
    setEvaluating(false);
  }, [evaluateRules]);

  const activeRuleTypes = rules.map((r) => r.ruleType);
  const availableRules = AUTOMATION_RULES.filter((ar) => !activeRuleTypes.includes(ar.type));

  if (isLoading && rules.length === 0) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScreenHeader
          title="AUTOMATIONS"
          action={{ label: 'NEW', onPress: () => {} }}
        />
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.coral} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScreenHeader
        title="AUTOMATIONS"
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
                {availableRules.map((ar, i) => (
                  <View key={ar.type} style={styles.addRuleItem}>
                    {i > 0 && (
                      <Text variant="body" color={colors.fgSecondary}>{' · '}</Text>
                    )}
                    <Pressable
                      onPress={() => handleAddRule(ar.type)}
                      accessibilityRole="button"
                      accessibilityLabel={`Add ${ar.label} automation`}
                    >
                      <Text variant="body" color={colors.fg}>
                        {ar.label.toUpperCase()}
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
          <EmptyState message="NO RULES." />
        }
        renderItem={({ item }) => (
          <AutomationCard
            item={item}
            onToggle={handleToggle}
            onDelete={handleDelete}
          />
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />

      {/* Error banner */}
      {error && (
        <View style={styles.errorBanner}>
          <Text variant="caption" color={colors.bg}>{error.toUpperCase()}</Text>
        </View>
      )}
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
  list: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },

  // Add section header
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

  // Rule card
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

  // Custom toggle — 44×24 pressable, 20×20 thumb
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

  // Error banner
  errorBanner: {
    position: 'absolute',
    bottom: spacing.xl,
    alignSelf: 'center',
    backgroundColor: colors.fg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
});
