import { useState, useCallback } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import { Text, TextInput, Button, Chip, Appbar, Snackbar } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useOrganizationStore } from '../../lib/stores/organization';
import { ORG_ROLE_LABELS, type OrgRole } from '../../lib/types/organization';
import { spacing, borderRadius } from '../../lib/constants/theme';

const ASSIGNABLE_ROLES: OrgRole[] = ['org_admin', 'dept_admin', 'member'];

export default function InviteMemberScreen() {
  const router = useRouter();
  const { departments, inviteMember } = useOrganizationStore();

  const [email, setEmail] = useState('');
  const [role, setRole] = useState<OrgRole>('member');
  const [departmentId, setDepartmentId] = useState<string | undefined>(undefined);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleInvite = useCallback(async () => {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) return;

    setIsSending(true);
    setError(null);

    try {
      await inviteMember({ email: trimmed, role, departmentId });
      router.back();
    } catch (err: any) {
      setError(err.message ?? 'Failed to send invite');
    } finally {
      setIsSending(false);
    }
  }, [email, role, departmentId, inviteMember, router]);

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title="Invite Member" />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="titleMedium" style={styles.sectionTitle}>
          Email Address
        </Text>
        <TextInput
          mode="outlined"
          placeholder="colleague@company.com"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          style={styles.input}
        />

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Role
        </Text>
        <View style={styles.chipRow}>
          {ASSIGNABLE_ROLES.map((r) => (
            <Chip key={r} selected={role === r} onPress={() => setRole(r)} style={styles.chip}>
              {ORG_ROLE_LABELS[r]}
            </Chip>
          ))}
        </View>

        {departments.length > 0 && (
          <>
            <Text variant="titleMedium" style={styles.sectionTitle}>
              Department (optional)
            </Text>
            <View style={styles.chipRow}>
              <Chip
                selected={!departmentId}
                onPress={() => setDepartmentId(undefined)}
                style={styles.chip}
              >
                None
              </Chip>
              {departments.map((d) => (
                <Chip
                  key={d.id}
                  selected={departmentId === d.id}
                  onPress={() => setDepartmentId(d.id)}
                  style={styles.chip}
                >
                  {d.name}
                </Chip>
              ))}
            </View>
          </>
        )}

        <Button
          mode="contained"
          onPress={handleInvite}
          disabled={!email.trim() || isSending}
          loading={isSending}
          style={styles.inviteBtn}
          contentStyle={styles.inviteBtnContent}
        >
          {isSending ? 'Sending...' : 'Send Invite'}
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
  inviteBtn: { marginTop: spacing.lg, borderRadius: borderRadius.md },
  inviteBtnContent: { paddingVertical: spacing.xs },
});
