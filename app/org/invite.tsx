import { useState, useCallback, useEffect } from 'react';
import { View, ScrollView, StyleSheet, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useOrganizationStore } from '../../lib/stores/organization';
import { ORG_ROLE_LABELS, type OrgRole } from '../../lib/types/organization';
import { isValidEmail } from '../../lib/auth/validation';
import { emitRouteEvent } from '../../lib/analytics/route-events';
import { ScreenHeader, Text, Input, Button, Divider } from '../../components/ui';
import { colors, spacing } from '../../lib/constants/design';
import { goBackOrFallback } from '../../lib/navigation/go-back-or-fallback';

const ASSIGNABLE_ROLES: OrgRole[] = ['org_admin', 'dept_admin', 'member'];

export default function InviteMemberScreen() {
  const router = useRouter();
  const { departments, inviteMember } = useOrganizationStore();

  const [email, setEmail] = useState('');
  const [role, setRole] = useState<OrgRole>('member');
  const [departmentId, setDepartmentId] = useState<string | undefined>(undefined);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    emitRouteEvent({ name: 'org_invite_view', route: '/org/invite' });
  }, []);

  const trimmedEmail = email.trim().toLowerCase();
  const emailValid = isValidEmail(trimmedEmail);

  const handleInvite = useCallback(async () => {
    if (!trimmedEmail) {
      setError('EMAIL IS REQUIRED.');
      return;
    }
    if (!emailValid) {
      setError('ENTER A VALID EMAIL ADDRESS.');
      return;
    }

    setIsSending(true);
    setError(null);

    try {
      await inviteMember({ email: trimmedEmail, role, departmentId });
      goBackOrFallback(router, '/org');
    } catch (err: any) {
      setError((err?.message ?? 'FAILED TO SEND INVITE').toUpperCase());
    } finally {
      setIsSending(false);
    }
  }, [trimmedEmail, emailValid, role, departmentId, inviteMember, router]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader title="INVITE MEMBER" showBack fallbackHref="/org" />
      <Divider />

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Input
          label="EMAIL ADDRESS"
          placeholder="colleague@company.com"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />

        <Text variant="caption" color={colors.fgSecondary}>
          ASSIGN A ROLE FOR ACCESS LEVEL.
        </Text>
        <View style={styles.chipRow}>
          {ASSIGNABLE_ROLES.map((nextRole) => (
            <Pressable
              key={nextRole}
              onPress={() => setRole(nextRole)}
              style={[styles.chip, role === nextRole && styles.chipActive]}
              accessibilityRole="radio"
              accessibilityLabel={ORG_ROLE_LABELS[nextRole]}
              accessibilityState={{ selected: role === nextRole }}
            >
              <Text variant="caption" color={role === nextRole ? colors.bg : colors.fgSecondary}>
                {ORG_ROLE_LABELS[nextRole].toUpperCase()}
              </Text>
            </Pressable>
          ))}
        </View>

        {departments.length > 0 ? (
          <>
            <Text variant="caption" color={colors.fgSecondary}>
              DEPARTMENT (OPTIONAL)
            </Text>
            <View style={styles.chipRow}>
              <Pressable
                onPress={() => setDepartmentId(undefined)}
                style={[styles.chip, !departmentId && styles.chipActive]}
                accessibilityRole="radio"
                accessibilityLabel="No department"
                accessibilityState={{ selected: !departmentId }}
              >
                <Text variant="caption" color={!departmentId ? colors.bg : colors.fgSecondary}>
                  NONE
                </Text>
              </Pressable>
              {departments.map((department) => (
                <Pressable
                  key={department.id}
                  onPress={() => setDepartmentId(department.id)}
                  style={[styles.chip, departmentId === department.id && styles.chipActive]}
                  accessibilityRole="radio"
                  accessibilityLabel={department.name}
                  accessibilityState={{ selected: departmentId === department.id }}
                >
                  <Text
                    variant="caption"
                    color={departmentId === department.id ? colors.bg : colors.fgSecondary}
                  >
                    {department.name.toUpperCase()}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : null}

        {error ? (
          <Text variant="caption" color={colors.coral}>
            {error}
          </Text>
        ) : null}

        <Button
          label={isSending ? 'SENDING INVITE...' : 'SEND INVITE'}
          mode="primary"
          onPress={handleInvite}
          disabled={isSending || !trimmedEmail || !emailValid}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderWidth: 0.5,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.fg,
    borderColor: colors.fg,
  },
});
