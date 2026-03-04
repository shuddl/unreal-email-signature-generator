import { useCallback, useEffect, useState } from 'react';
import { View, FlatList, StyleSheet, Alert } from 'react-native';
import {
  Text,
  Card,
  Switch,
  Button,
  Chip,
  Appbar,
  ActivityIndicator,
  Snackbar,
  useTheme,
} from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useAutomationStore } from '../../lib/stores/automations';
import { AUTOMATION_RULES, type AutomationRuleRecord } from '../../lib/types/automation';
import { spacing, borderRadius, theme as appTheme } from '../../lib/constants/theme';

export default function AutomationsScreen() {
  const router = useRouter();
  const theme = useTheme();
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

  const getMeta = (type: string) => AUTOMATION_RULES.find((r) => r.type === type);

  const renderItem = useCallback(
    ({ item }: { item: AutomationRuleRecord }) => {
      const meta = getMeta(item.ruleType);
      return (
        <Card
          style={styles.card}
          mode="outlined"
          onLongPress={() => handleDelete(item.id, meta?.label ?? item.ruleType)}
        >
          <Card.Content style={styles.cardContent}>
            <View style={styles.cardHeader}>
              <View style={styles.cardTitleArea}>
                <Text variant="titleSmall">{meta?.label ?? item.ruleType}</Text>
                <Text variant="bodySmall" style={styles.description}>
                  {meta?.description}
                </Text>
              </View>
              <Switch
                value={item.isActive}
                onValueChange={() => handleToggle(item.id, item.isActive)}
              />
            </View>
            {item.lastTriggeredAt && (
              <Text variant="labelSmall" style={styles.triggered}>
                Last triggered: {new Date(item.lastTriggeredAt).toLocaleDateString()}
              </Text>
            )}
          </Card.Content>
        </Card>
      );
    },
    [handleToggle, handleDelete]
  );

  if (isLoading && rules.length === 0) {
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
        <Appbar.Content title="Automations" />
        <Appbar.Action icon="play-circle-outline" onPress={handleEvaluate} disabled={evaluating} />
      </Appbar.Header>

      <FlatList
        data={rules}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          availableRules.length > 0 ? (
            <View style={styles.addSection}>
              <Text variant="titleSmall" style={styles.addTitle}>
                Add Automation
              </Text>
              <View style={styles.chipRow}>
                {availableRules.map((ar) => (
                  <Chip
                    key={ar.type}
                    icon="plus"
                    onPress={() => handleAddRule(ar.type)}
                    style={styles.chip}
                  >
                    {ar.label}
                  </Chip>
                ))}
              </View>
            </View>
          ) : null
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text variant="bodyLarge">No automations configured</Text>
            <Text variant="bodySmall" style={styles.emptyHint}>
              Add rules above to automate your analytics workflow
            </Text>
          </View>
        }
      />

      <Snackbar visible={!!error} onDismiss={() => {}} duration={4000}>
        {error}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { padding: spacing.md, paddingBottom: spacing.xxl },
  card: { marginBottom: spacing.sm, borderRadius: borderRadius.md },
  cardContent: { paddingVertical: spacing.sm },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitleArea: { flex: 1, marginRight: spacing.md },
  description: { color: appTheme.colors.textSecondary, marginTop: 2 },
  triggered: { color: appTheme.colors.textTertiary, marginTop: spacing.xs },
  addSection: { marginBottom: spacing.lg },
  addTitle: { marginBottom: spacing.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { marginBottom: spacing.xs },
  empty: { alignItems: 'center', paddingTop: spacing.xxl },
  emptyHint: { color: appTheme.colors.textSecondary, marginTop: spacing.xs },
});
