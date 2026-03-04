import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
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
    backgroundColor: '#1A1A2E',
    marginHorizontal: spacing.lg,
    padding: spacing.lg,
    borderRadius: borderRadius.lg,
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
    fontSize: 20,
    fontWeight: '700',
    marginBottom: spacing.xs,
    textAlign: 'center',
    color: '#F0F0FF',
  },
  templateName: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: spacing.md,
    textAlign: 'center',
    color: '#F0F0FF',
  },
  description: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: spacing.lg,
    color: '#8888AA',
  },
  upgradeButton: {
    width: '100%',
    marginBottom: spacing.sm,
    backgroundColor: '#7C3AED',
    borderRadius: borderRadius.sm,
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  upgradeButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  browseButton: {
    width: '100%',
    paddingVertical: spacing.sm,
    alignItems: 'center',
  },
  browseButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#7C3AED',
  },
});
