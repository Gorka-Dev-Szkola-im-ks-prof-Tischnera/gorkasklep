import { Text, View } from 'react-native';

import { layout, spacing, typography, useAppTheme } from '@/theme';
import { ActionButton } from './ActionButton';

type Action = { label: string; onPress: () => void };

type Props = {
  message: string;
  isError?: boolean;
  action?: Action;
  secondaryAction?: Action;
};

/** Komunikat na środku ekranu albo pustej listy (błąd, brak wyników) z opcjonalnymi przyciskami. */
export function CenteredMessage({ message, isError = false, action, secondaryAction }: Props) {
  const { colors } = useAppTheme();
  return (
    <View
      style={[
        layout.screen,
        layout.centeredContent,
        layout.horizontalPadding,
        { backgroundColor: colors.background, paddingVertical: spacing.large, gap: spacing.medium },
      ]}
    >
      <Text
        style={{
          fontSize: typography.body.fontSize,
          color: isError ? colors.error : colors.onSurfaceVariant,
          textAlign: 'center',
        }}
      >
        {message}
      </Text>
      {(action || secondaryAction) && (
        <View style={{ alignItems: 'center' }}>
          {action && <ActionButton label={action.label} onPress={action.onPress} />}
          {secondaryAction && (
            <ActionButton variant="text" label={secondaryAction.label} onPress={secondaryAction.onPress} />
          )}
        </View>
      )}
    </View>
  );
}
