import { useState, useCallback } from 'react';
import { View, ScrollView, StyleSheet, TouchableOpacity, ActivityIndicator, TextInput, Text, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { useOrganizationStore } from '../../lib/stores/organization';
import { ORG_ROLE_LABELS, type OrgRole } from '../../lib/types/organization';
import { spacing, borderRadius } from '../../lib/constants/theme';

const C = {
  bg: '#080810',
  surface: '#0F0F18',
  card: '#12121E',
  border: '#2A2A4A',
  text: '#F0F0FF',
  textMuted: '#8888AA',
  textPlaceholder: '#555577',
  error: '#FF4D6A',
  primary: '#7C3AED',
  primaryLight: '#1E0A3C',
  white: '#FFFFFF',
} as const;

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
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} accessibilityLabel="Go back">
          <Text style={styles.backText}>{'<'} Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Invite Member</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.sectionTitle}>Email Address</Text>
        <TextInput
          style={styles.input}
          placeholder="colleague@company.com"
          placeholderTextColor={C.textPlaceholder}
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <Text style={styles.sectionTitle}>Role</Text>
        <View style={styles.chipRow}>
          {ASSIGNABLE_ROLES.map((r) => (
            <Pressable
              key={r}
              onPress={() => setRole(r)}
              style={[styles.chip, role === r && styles.chipSelected]}
              accessibilityRole="radio"
              accessibilityLabel={ORG_ROLE_LABELS[r]}
              accessibilityState={{ selected: role === r }}
            >
              <Text style={[styles.chipText, role === r && styles.chipTextSelected]}>
                {ORG_ROLE_LABELS[r]}
              </Text>
            </Pressable>
          ))}
        </View>

        {departments.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Department (optional)</Text>
            <View style={styles.chipRow}>
              <Pressable
                onPress={() => setDepartmentId(undefined)}
                style={[styles.chip, !departmentId && styles.chipSelected]}
                accessibilityRole="radio"
                accessibilityLabel="No department"
                accessibilityState={{ selected: !departmentId }}
              >
                <Text style={[styles.chipText, !departmentId && styles.chipTextSelected]}>None</Text>
              </Pressable>
              {departments.map((d) => (
                <Pressable
                  key={d.id}
                  onPress={() => setDepartmentId(d.id)}
                  style={[styles.chip, departmentId === d.id && styles.chipSelected]}
                  accessibilityRole="radio"
                  accessibilityLabel={d.name}
                  accessibilityState={{ selected: departmentId === d.id }}
                >
                  <Text style={[styles.chipText, departmentId === d.id && styles.chipTextSelected]}>
                    {d.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        )}

        {error ? (
          <Text style={styles.errorText}>{error}</Text>
        ) : null}

        <Pressable
          style={({ pressed }) => [
            styles.inviteBtn,
            (!email.trim() || isSending) && styles.inviteBtnDisabled,
            pressed && styles.inviteBtnPressed,
          ]}
          onPress={handleInvite}
          disabled={!email.trim() || isSending}
          accessibilityLabel="Send Invite"
        >
          {isSending ? (
            <ActivityIndicator color={C.white} size="small" />
          ) : (
            <Text style={styles.inviteBtnText}>{isSending ? 'Sending...' : 'Send Invite'}</Text>
          )}
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  backBtn: { width: 60 },
  backText: { color: C.primary, fontSize: 15 },
  headerTitle: { fontSize: 17, fontWeight: '600', color: C.text },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: C.text,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  input: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: borderRadius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: C.text,
    fontSize: 15,
    marginBottom: 0,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: borderRadius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    marginBottom: spacing.xs,
  },
  chipSelected: { backgroundColor: C.primaryLight, borderColor: C.primary },
  chipText: { fontSize: 13, color: C.textMuted, fontWeight: '500' },
  chipTextSelected: { color: C.primary, fontWeight: '700' },
  errorText: { color: C.error, fontSize: 13, marginTop: spacing.sm },
  inviteBtn: {
    backgroundColor: C.primary,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md,
    alignItems: 'center',
    marginTop: spacing.lg,
  },
  inviteBtnDisabled: { opacity: 0.5 },
  inviteBtnPressed: { opacity: 0.85 },
  inviteBtnText: { color: C.white, fontSize: 16, fontWeight: '700' },
});
