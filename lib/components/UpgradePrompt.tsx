import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, radius, spacing, touchTarget, type } from '../constants/design';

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
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          <View style={styles.iconRow}>
            <Text style={styles.lockIcon}>🔒</Text>
          </View>

          <Text style={styles.heading}>Premium Template</Text>

          <Text style={styles.templateName}>{templateName}</Text>

          <Text style={styles.description}>
            Upgrade to Pro to unlock this template and all premium designs.
          </Text>

          <TouchableOpacity style={styles.upgradeButton} onPress={onDismiss}>
            <Text style={styles.upgradeButtonText}>👑  Upgrade Coming Soon</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.browseButton} onPress={onBrowseFree}>
            <Text style={styles.browseButtonText}>Browse Free Templates</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    backgroundColor: colors.surface,
    marginHorizontal: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.lg,
    alignItems: 'center',
    width: '85%',
  },
  iconRow: {
    marginBottom: spacing.md,
  },
  lockIcon: {
    fontSize: 32,
  },
  heading: {
    ...type.headline,
    marginBottom: spacing.xs,
    textAlign: 'center',
    color: colors.fg,
  },
  templateName: {
    ...type.title,
    marginBottom: spacing.md,
    textAlign: 'center',
    color: colors.fg,
  },
  description: {
    ...type.body,
    textAlign: 'center',
    marginBottom: spacing.lg,
    color: colors.fgSecondary,
  },
  upgradeButton: {
    width: '100%',
    marginBottom: spacing.sm,
    backgroundColor: colors.fg,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    minHeight: touchTarget.min,
    justifyContent: 'center',
    alignItems: 'center',
  },
  upgradeButtonText: {
    ...type.body,
    fontWeight: '700',
    color: colors.white,
  },
  browseButton: {
    width: '100%',
    paddingVertical: spacing.sm,
    minHeight: touchTarget.min,
    justifyContent: 'center',
    alignItems: 'center',
  },
  browseButtonText: {
    ...type.body,
    fontWeight: '500',
    color: colors.coral,
  },
});
