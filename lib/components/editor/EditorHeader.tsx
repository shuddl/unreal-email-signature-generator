import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { spacing } from '../../constants/theme';

// ─── Color palette ────────────────────────────────────────────────────────────

const C = {
  background: '#080810',
  surface: '#0F0F18',
  onSurface: '#F0F0FF',
  onSurfaceVariant: '#8888AA',
  primary: '#7C3AED',
  border: '#2A2A4A',
} as const;

interface EditorHeaderProps {
  name: string;
  onNameChange: (name: string) => void;
  onSave: () => void;
  isDirty: boolean;
  onStylePress: () => void;
  onCopyPress: () => void;
  onHistoryPress: () => void;
}

export function EditorHeader({
  name,
  onNameChange,
  onSave,
  isDirty,
  onStylePress,
  onCopyPress,
  onHistoryPress,
}: EditorHeaderProps) {
  const router = useRouter();

  return (
    <View style={styles.header}>
      <TouchableOpacity style={styles.backButton} onPress={() => router.back()} accessibilityLabel="Go back">
        <Text style={styles.backIcon}>‹</Text>
      </TouchableOpacity>

      <TextInput
        value={name}
        onChangeText={onNameChange}
        style={styles.nameInput}
        placeholder="Signature Name"
        placeholderTextColor={C.onSurfaceVariant}
      />

      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.actionButton, !isDirty && styles.actionButtonDisabled]}
          onPress={onSave}
          disabled={!isDirty}
          accessibilityLabel="Save"
        >
          <Text style={[styles.actionIcon, !isDirty && styles.actionIconDisabled]}>💾</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionButton} onPress={onStylePress} accessibilityLabel="Style">
          <Text style={styles.actionIcon}>🎨</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionButton} onPress={onCopyPress} accessibilityLabel="Copy">
          <Text style={styles.actionIcon}>📋</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionButton} onPress={onHistoryPress} accessibilityLabel="History">
          <Text style={styles.actionIcon}>🕒</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    height: 56,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backIcon: {
    fontSize: 28,
    color: C.onSurface,
    lineHeight: 32,
  },
  nameInput: {
    flex: 1,
    marginHorizontal: spacing.xs,
    backgroundColor: 'transparent',
    color: C.onSurface,
    fontSize: 16,
    fontWeight: '500',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionButton: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionButtonDisabled: {
    opacity: 0.3,
  },
  actionIcon: {
    fontSize: 18,
  },
  actionIconDisabled: {
    opacity: 0.4,
  },
});
