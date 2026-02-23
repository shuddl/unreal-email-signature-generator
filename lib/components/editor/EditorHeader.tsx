import { StyleSheet } from 'react-native';
import { Appbar, TextInput } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { spacing } from '../../constants/theme';

interface EditorHeaderProps {
  name: string;
  onNameChange: (name: string) => void;
  onSave: () => void;
  isDirty: boolean;
  onStylePress: () => void;
}

export function EditorHeader({ name, onNameChange, onSave, isDirty, onStylePress }: EditorHeaderProps) {
  const router = useRouter();

  return (
    <Appbar.Header style={styles.header}>
      <Appbar.BackAction onPress={() => router.back()} />
      <TextInput
        value={name}
        onChangeText={onNameChange}
        mode="flat"
        dense
        style={styles.nameInput}
        placeholder="Signature Name"
      />
      <Appbar.Action
        icon="content-save"
        onPress={onSave}
        disabled={!isDirty}
      />
      <Appbar.Action icon="palette" onPress={onStylePress} />
    </Appbar.Header>
  );
}

const styles = StyleSheet.create({
  header: {
    elevation: 0,
  },
  nameInput: {
    flex: 1,
    marginHorizontal: spacing.sm,
    backgroundColor: 'transparent',
  },
});
