import { StyleSheet, View } from 'react-native';
import { Button, Modal, Portal, Text, useTheme } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { spacing, borderRadius } from '../constants/theme';

interface UpgradePromptProps {
  visible: boolean;
  templateName: string;
  onDismiss: () => void;
  onBrowseFree: () => void;
}

export function UpgradePrompt({
  visible,
  templateName,
  onDismiss,
  onBrowseFree,
}: UpgradePromptProps) {
  const theme = useTheme();

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={onDismiss}
        contentContainerStyle={[styles.container, { backgroundColor: theme.colors.surface }]}
      >
        <View style={styles.iconRow}>
          <MaterialCommunityIcons name="lock" size={32} color={theme.colors.tertiary} />
        </View>

        <Text variant="headlineSmall" style={styles.heading}>
          Premium Template
        </Text>

        <Text variant="titleMedium" style={styles.templateName}>
          {templateName}
        </Text>

        <Text
          variant="bodyMedium"
          style={[styles.description, { color: theme.colors.onSurfaceVariant }]}
        >
          Upgrade to Pro to unlock this template and all premium designs.
        </Text>

        <Button mode="contained" onPress={onDismiss} style={styles.upgradeButton} icon="crown">
          Upgrade Coming Soon
        </Button>

        <Button mode="text" onPress={onBrowseFree} style={styles.browseButton}>
          Browse Free Templates
        </Button>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: spacing.lg,
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
  },
  iconRow: {
    marginBottom: spacing.md,
  },
  heading: {
    fontWeight: '700',
    marginBottom: spacing.xs,
    textAlign: 'center',
  },
  templateName: {
    marginBottom: spacing.md,
    textAlign: 'center',
  },
  description: {
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
  upgradeButton: {
    width: '100%',
    marginBottom: spacing.sm,
  },
  browseButton: {
    width: '100%',
  },
});
