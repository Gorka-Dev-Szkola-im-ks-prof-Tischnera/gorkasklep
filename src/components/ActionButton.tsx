import { Button, OutlinedButton, Text, TextButton } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';

import { Host } from '@/components/ComposeHost';
import { layout, useAppTheme } from '@/theme';

export type ActionButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'filled' | 'outlined' | 'text';
  enabled?: boolean;
  destructive?: boolean;
  /** Na całą szerokość rodzica; domyślnie przycisk ma szerokość tekstu. */
  fullWidth?: boolean;
};

const BUTTONS = { filled: Button, outlined: OutlinedButton, text: TextButton };

/** Natywny przycisk do zwykłych widoków RN (ma własny `Host`). Na iOS: ActionButton.ios.tsx. */
export function ActionButton({
  label,
  onPress,
  variant = 'filled',
  enabled = true,
  destructive = false,
  fullWidth = false,
}: ActionButtonProps) {
  const { scheme, colors } = useAppTheme();
  const NativeButton = BUTTONS[variant];
  return (
    <Host
      colorScheme={scheme}
      matchContents={fullWidth ? { vertical: true } : true}
      style={fullWidth ? layout.fullWidth : undefined}
    >
      <NativeButton enabled={enabled} modifiers={fullWidth ? [fillMaxWidth()] : undefined} onClick={onPress}>
        <Text color={destructive ? colors.error : undefined}>{label}</Text>
      </NativeButton>
    </Host>
  );
}
