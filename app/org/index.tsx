import { useCallback, useEffect } from 'react';
import { View, FlatList, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useOrganizationStore } from '../../lib/stores/organization';
import { ORG_ROLE_LABELS, type OrgMemberRecord } from '../../lib/types/organization';
import { emitRouteEvent } from '../../lib/analytics/route-events';
import { ScreenHeader, Text, Button, Divider, EmptyState } from '../../components/ui';
import { colors, spacing, type as typeTokens } from '../../lib/constants/design';

// Derive initials from display name or email for the avatar square
function getInitials(displayName: string | null, email: string): string {
  if (displayName) {
    return displayName
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  }
  return email[0]?.toUpperCase() ?? '?';
}

export default function OrgScreen() {
  const router = useRouter();
  const {
    org,
    members,
    isLoading,
    loadOrg,
    loadMembers,
    loadDepartments,
    removeMember,
  } = useOrganizationStore();

  useEffect(() => {
    emitRouteEvent({ name: 'org_overview_view', route: '/org' });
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
    ({ item, index }: { item: OrgMemberRecord; index: number }) => (
      <View>
        <View
          style={styles.memberRow}
          accessible
          accessibilityLabel={`${item.displayName ?? item.email}, ${ORG_ROLE_LABELS[item.role]}`}
        >
          {/* Initials square — no border radius per design system */}
          <View style={styles.initialsBox}>
            <Text variant="caption" color={colors.fg} style={styles.initialsText}>
              {getInitials(item.displayName, item.email)}
            </Text>
          </View>

          <View style={styles.memberInfo}>
            <Text variant="title" color={colors.fg}>
              {item.displayName ?? item.email}
            </Text>
            {item.displayName ? (
              <Text variant="caption" color={colors.fgSecondary}>
                {item.email}
              </Text>
            ) : null}
          </View>

          <Text variant="caption" color={colors.fgSecondary}>
            {ORG_ROLE_LABELS[item.role].toUpperCase()}
          </Text>
        </View>
        <Divider />
      </View>
    ),
    [handleRemoveMember]
  );

  const ListHeader = (
    <>
      <ScreenHeader title="ORGANIZATION" showBack />
      <Divider />
      {org ? (
        <Text variant="headline" color={colors.fg} style={styles.orgName}>
          {org.name}
        </Text>
      ) : null}
      <Divider />
      <Text variant="caption" color={colors.fgSecondary} style={styles.sectionLabel}>
        MEMBERS
      </Text>
    </>
  );

  const ListFooter = (
    <View style={styles.footer}>
      <Button
        mode="ghost"
        label="INVITE MEMBER"
        onPress={() => router.push('/org/invite')}
        fullWidth
      />
      <View style={styles.footerGap} />
      <Button
        mode="ghost"
        label="BRAND KIT"
        onPress={() => router.push('/org/brand-kit')}
        fullWidth
      />
    </View>
  );

  if (!org && !isLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top']}>
        <ScreenHeader title="ORGANIZATION" showBack />
        <Divider />
        <EmptyState
          message={'NO\nORG\nFOUND.'}
          actionLabel="GO BACK"
          onAction={() => router.back()}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <FlatList
        data={members}
        keyExtractor={(item) => item.id}
        renderItem={renderMember}
        ListHeaderComponent={ListHeader}
        ListFooterComponent={ListFooter}
        ListEmptyComponent={
          isLoading ? null : (
            <View style={styles.emptyMembers}>
              <Text variant="caption" color={colors.fgSecondary}>
                NO MEMBERS YET
              </Text>
            </View>
          )
        }
        contentContainerStyle={styles.listContent}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  listContent: {
    paddingBottom: spacing.xxl,
  },
  orgName: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  sectionLabel: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    paddingTop: spacing.xs,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.md,
    backgroundColor: colors.bg,
  },
  initialsBox: {
    width: 36,
    height: 36,
    borderWidth: 0.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  initialsText: {
    letterSpacing: 0,
  },
  memberInfo: {
    flex: 1,
    gap: 2,
  },
  emptyMembers: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    gap: spacing.sm,
  },
  footerGap: {
    height: spacing.sm,
  },
});
