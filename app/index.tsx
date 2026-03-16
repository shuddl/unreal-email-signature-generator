import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Redirect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../lib/stores/auth';
import { useSignatureStore } from '../lib/stores/signatures';
import { Button, Text } from '../components/ui';
import { colors, spacing } from '../lib/constants/design';

function RouteStatePanel({
  eyebrow,
  title,
  body,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
  isLoading = false,
}: {
  eyebrow: string;
  title: string;
  body: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  isLoading?: boolean;
}) {
  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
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
        {isLoading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="small" color={colors.coral} />
            <Text variant="caption" color={colors.fgSecondary}>
              {actionLabel}
            </Text>
          </View>
        ) : actionLabel && onAction ? (
          <View style={styles.routeStateActions}>
            <View style={styles.routeStateActionWrap}>
              <Button label={actionLabel} onPress={onAction} mode="primary" />
            </View>
            {secondaryActionLabel && onSecondaryAction ? (
              <View style={styles.routeStateSecondaryActionWrap}>
                <Button
                  label={secondaryActionLabel}
                  onPress={onSecondaryAction}
                  mode="ghost"
                  fullWidth={false}
                />
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

export default function Index() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const { signatures, loadSignatures, isLoading, error } = useSignatureStore();
  const hasRequestedWorkspace = useRef(false);
  const [shouldBypassWorkspaceRestore, setShouldBypassWorkspaceRestore] = useState(false);

  const restoreWorkspace = useCallback(() => {
    setShouldBypassWorkspaceRestore(false);
    hasRequestedWorkspace.current = true;
    void loadSignatures();
  }, [loadSignatures]);

  useEffect(() => {
    if (isAuthenticated) {
      if (!hasRequestedWorkspace.current) {
        restoreWorkspace();
      }
    } else {
      hasRequestedWorkspace.current = false;
      setShouldBypassWorkspaceRestore(false);
    }
  }, [isAuthenticated, restoreWorkspace]);

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  if (shouldBypassWorkspaceRestore) {
    return <Redirect href="/setup" />;
  }

  if (!hasRequestedWorkspace.current || isLoading) {
    return (
      <RouteStatePanel
        eyebrow="Workspace"
        title="Loading your workspace"
        body="Restoring your saved signatures so we can send you to the right place instead of dropping you on a blank screen."
        actionLabel="LOADING WORKSPACE..."
        isLoading
      />
    );
  }

  if (error && signatures.length === 0) {
    return (
      <RouteStatePanel
        eyebrow="Load issue"
        title="Workspace failed to load"
        body="We could not restore your saved signatures. Retry before continuing so setup does not override an existing workspace."
        actionLabel="RETRY WORKSPACE"
        onAction={restoreWorkspace}
        secondaryActionLabel="CONTINUE TO SETUP"
        onSecondaryAction={() => {
          setShouldBypassWorkspaceRestore(true);
        }}
      />
    );
  }

  // First-time user → setup flow
  if (signatures.length === 0) {
    return <Redirect href="/setup" />;
  }

  return <Redirect href="/(tabs)/signatures" />;
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  routeState: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xxl,
  },
  routeStateBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: spacing.md,
  },
  routeStateTitle: {
    marginBottom: spacing.sm,
  },
  routeStateBody: {
    maxWidth: 320,
  },
  routeStateActionWrap: {
    alignSelf: 'flex-start',
  },
  routeStateActions: {
    marginTop: spacing.lg,
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  routeStateSecondaryActionWrap: {
    alignSelf: 'flex-start',
  },
  loadingWrap: {
    marginTop: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
