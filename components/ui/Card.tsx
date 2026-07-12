import { View, Pressable, StyleSheet, ViewProps, ViewStyle } from 'react-native';
import { colors, radius, spacing } from '../../lib/constants/design';

interface Props extends ViewProps {
  padding?: number;
  highlighted?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  /**
   * VoiceOver label for the entire card. REQUIRED when onPress is set
   * (interactive cards must announce themselves to assistive tech).
   * Pass a string that describes the card's purpose, e.g. "Open
   * signature 'Sales pitch'".
   */
  accessibilityLabel?: string;
}

export function Card({
  padding = spacing.md,
  highlighted,
  style,
  children,
  onPress,
  onLongPress,
  accessibilityLabel,
  ...props
}: Props) {
  const cardStyle = [
    styles.card,
    highlighted && styles.highlighted,
    { padding },
    style,
  ] as ViewStyle[];

  if (onPress || onLongPress) {
    return (
      <Pressable
        onPress={onPress}
        onLongPress={onLongPress}
        style={cardStyle}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        {...props}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View style={cardStyle} {...props}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 0.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: radius.none,
  },
  highlighted: {
    borderColor: colors.coral,
  },
});
