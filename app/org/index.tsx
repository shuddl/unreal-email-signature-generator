import { useCallback, useEffect } from 'react';
import { View, FlatList, StyleSheet, Alert } from 'react-native';
import {
  Text,
  Card,
  Chip,
  Button,
  Appbar,
  ActivityIndicator,
  Snackbar,
  Divider,
  useTheme,
} from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useOrganizationStore } from '../../lib/stores/organization';
import { ORG_ROLE_LABELS, type OrgMemberRecord } from '../../lib/types/organization';
import { spacing, borderRadius, theme as appTheme } from '../../lib/constants/theme';

export default function OrgCommandCenterScreen() {
  const router = useRouter();
  const theme = useTheme();
  const {
    org,
    members,
    departments,
    compliance,
    isLoading,
    error,
    loadOrg,
    loadMembers,
    loadDepartments,
    removeMember,
  } = useOrganizationStore();

  useEffect(() => {
    loadOrg().then(() => {
      loadMembers();
      loadDepartments();
    });
  }, [loadOrg, loadMembers, loadDepartments]);

  const handleRemoveMember = useCallback(
    (id: string, name: string | null) => {
      Alert.alert('Remove Member', `Remove ${name ?? 'this member'}?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: () => removeMember(id) },
      ]);
    },
    [removeMember]
  );

  const renderMember = useCallback(
    ({ item }: { item: OrgMemberRecord }) => (
      <Card
        style={styles.memberCard}
        mode="outlined"
        onLongPress={() => handleRemoveMember(item.id, item.displayName)}
      >
        <Card.Content style={styles.memberContent}>
          <View style={styles.memberInfo}>
            <Text variant="titleSmall">{item.displayName ?? item.email}</Text>
            <Text variant="bodySmall" style={styles.email}>
              {item.email}
            </Text>
          </View>
          <Chip compact style={styles.roleChip}>
            {ORG_ROLE_LABELS[item.role]}
          </Chip>
        </Card.Content>
      </Card>
    ),
    [handleRemoveMember]
  );

  if (isLoading && !org) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (!org) {
    return (
      <View style={styles.container}>
        <Appbar.Header>
          <Appbar.BackAction onPress={() => router.back()} />
          <Appbar.Content title="Organization" />
        </Appbar.Header>
        <View style={styles.empty}>
          <Text variant="bodyLarge">No organization found</Text>
          <Text variant="bodySmall" style={styles.emptyHint}>
            Create an organization to manage your team&apos;s signatures
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title={org.name} subtitle="Command Center" />
        <Appbar.Action icon="account-plus" onPress={() => router.push('/org/invite')} />
      </Appbar.Header>

      <FlatList
        data={members}
        keyExtractor={(item) => item.id}
        renderItem={renderMember}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <>
            {/* Compliance Stats */}
            {compliance && (
              <View style={styles.statsRow}>
                <StatCard
                  label="Members"
                  value={compliance.totalMembers.toString()}
                  color={theme.colors.primary}
                />
                <StatCard
                  label="Adoption"
                  value={`${compliance.adoptionRate}%`}
                  color={
                    compliance.adoptionRate >= 80
                      ? appTheme.colors.success
                      : compliance.adoptionRate >= 50
                        ? appTheme.colors.warning
                        : appTheme.colors.error
                  }
                />
                <StatCard
                  label="Missing"
                  value={compliance.missingSignatures.toString()}
                  color={
                    compliance.missingSignatures > 0
                      ? appTheme.colors.error
                      : appTheme.colors.success
                  }
                />
              </View>
            )}

            {/* Departments */}
            {departments.length > 0 && (
              <View style={styles.section}>
                <Text variant="titleSmall" style={styles.sectionTitle}>
                  Departments
                </Text>
                <View style={styles.chipRow}>
                  {departments.map((d) => (
                    <Chip key={d.id} style={styles.deptChip}>
                      {d.name} ({members.filter((m) => m.departmentId === d.id).length})
                    </Chip>
                  ))}
                </View>
              </View>
            )}

            {/* Brand Kit Status */}
            <View style={styles.section}>
              <Text variant="titleSmall" style={styles.sectionTitle}>
                Brand Kit
              </Text>
              <Text variant="bodySmall" style={styles.brandStatus}>
                {org.brandKit
                  ? `${org.brandKit.requiredBlocks?.length ?? 0} required blocks, ${org.brandKit.allowedColors?.primary?.length ?? 0} primary colors`
                  : 'Not configured'}
              </Text>
              <Button
                mode="outlined"
                compact
                style={styles.brandBtn}
                onPress={() => router.push('/org/brand-kit')}
              >
                {org.brandKit ? 'Edit Brand Kit' : 'Configure Brand Kit'}
              </Button>
            </View>

            <Divider style={styles.divider} />
            <Text variant="titleSmall" style={styles.sectionTitle}>
              Members ({members.length})
            </Text>
          </>
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text variant="bodyMedium">No members yet</Text>
            <Text variant="bodySmall" style={styles.emptyHint}>
              Invite team members to get started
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

function StatCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={styles.statCard}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { padding: spacing.md, paddingBottom: spacing.xxl },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  statCard: {
    flex: 1,
    backgroundColor: appTheme.colors.surfaceLight,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    alignItems: 'center',
  },
  statValue: { fontSize: 28, fontWeight: '700' },
  statLabel: { fontSize: 12, color: appTheme.colors.textSecondary, marginTop: 2 },
  section: { marginBottom: spacing.md },
  sectionTitle: { marginBottom: spacing.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  deptChip: { marginBottom: spacing.xs },
  brandStatus: { color: appTheme.colors.textSecondary, marginBottom: spacing.sm },
  brandBtn: { alignSelf: 'flex-start', borderRadius: borderRadius.sm },
  divider: { marginVertical: spacing.md },
  memberCard: { marginBottom: spacing.sm, borderRadius: borderRadius.md },
  memberContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  memberInfo: { flex: 1 },
  email: { color: appTheme.colors.textSecondary, marginTop: 2 },
  roleChip: { marginLeft: spacing.sm },
  empty: { alignItems: 'center', paddingTop: spacing.xxl },
  emptyHint: { color: appTheme.colors.textSecondary, marginTop: spacing.xs },
});
