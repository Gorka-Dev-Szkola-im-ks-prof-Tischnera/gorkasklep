import { Button, Column, Host, Text, TextButton } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { Text as NativeText, View } from 'react-native';

import { layout, spacing, typography, useAppTheme } from '@/theme';

type Action = { label: string; onPress: () => void };

type Props = {
  message: string;
  isError?: boolean;
  action?: Action;
  secondaryAction?: Action;
};

/** Komunikat na środku ekranu albo pustej listy (błąd, brak wyników) z opcjonalnymi przyciskami. */
export function CenteredMessage({ message, isError = false, action, secondaryAction }: Props) {
  const { scheme, colors } = useAppTheme();
  return (
    <View
      style={[
        layout.screen,
        layout.centeredContent,
        layout.horizontalPadding,
        { backgroundColor: colors.background, paddingVertical: spacing.large, gap: spacing.medium },
      ]}
    >
      <NativeText
        style={{
          fontSize: typography.body.fontSize,
          color: isError ? colors.error : colors.onSurfaceVariant,
          textAlign: 'center',
        }}
      >
        {message}
      </NativeText>
      {(action || secondaryAction) && (
        <Host colorScheme={scheme} matchContents={{ vertical: true }} style={layout.fullWidth}>
          <Column horizontalAlignment="center" modifiers={[fillMaxWidth()]}>
            {action && (
              <Button onClick={action.onPress}>
                <Text>{action.label}</Text>
              </Button>
            )}
            {secondaryAction && (
              <TextButton onClick={secondaryAction.onPress}>
                <Text>{secondaryAction.label}</Text>
              </TextButton>
            )}
          </Column>
        </Host>
      )}
    </View>
  );
}
