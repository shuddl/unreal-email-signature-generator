import { Text as RNText, TextProps } from 'react-native';
import { type } from '../../lib/constants/design';

type Variant = keyof typeof type;

interface Props extends TextProps {
  variant?: Variant;
  color?: string;
}

export function Text({ variant = 'body', color, style, ...props }: Props) {
  return (
    <RNText
      style={[type[variant], color ? { color } : undefined, style]}
      {...props}
    />
  );
}
