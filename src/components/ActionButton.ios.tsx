import { Button, Host, Text } from '@expo/ui/swift-ui';
import { buttonBorderShape, buttonStyle, disabled, foregroundStyle, tint } from '@expo/ui/swift-ui/modifiers';
import { isLiquidGlassAvailable } from 'expo-glass-effect';

import { layout, useAppTheme } from '@/theme';
import type { ActionButtonProps } from './ActionButton';
import { FormButton } from './swiftui';

const STYLES = isLiquidGlassAvailable()
  ? ({ filled: 'glassProminent', outlined: 'glass', text: 'borderless' } as const)
  : ({ filled: 'borderedProminent', outlined: 'bordered', text: 'borderless' } as const);
const KINDS = { filled: 'prominent', outlined: 'glass', text: 'plain' } as const;

/** Natywny przycisk SwiftUI do zwykłych widoków RN (ma własny `Host`). */
export function ActionButton({
  label,
  onPress,
  variant = 'filled',
  enabled = true,
  destructive = false,
  fullWidth = false,
}: ActionButtonProps) {
  const { scheme, colors } = useAppTheme();

  if (fullWidth) {
    return (
      <Host colorScheme={scheme} matchContents={{ vertical: true }} style={layout.fullWidth}>
        <FormButton kind={KINDS[variant]} label={label} enabled={enabled} destructive={destructive} onPress={onPress} />
      </Host>
    );
  }

  let color = variant === 'filled' ? colors.onPrimary : colors.primary;
  if (destructive) color = colors.error;
  if (!enabled) color = colors.onSurfaceVariant;
  return (
    <Host colorScheme={scheme} matchContents>
      <Button
        onPress={onPress}
        modifiers={[
          buttonStyle(STYLES[variant]),
          buttonBorderShape('capsule'),
          ...(variant === 'filled' ? [tint(colors.primary)] : []),
          disabled(!enabled),
        ]}
      >
        <Text modifiers={[foregroundStyle(color)]}>{label}</Text>
      </Button>
    </Host>
  );
}
