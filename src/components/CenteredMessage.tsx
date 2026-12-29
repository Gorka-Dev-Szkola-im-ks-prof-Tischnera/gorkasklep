import { Image } from 'expo-image';
import { View } from 'react-native';

import { Text } from '@/components/Text';
import { useScreenLayout } from '@/hooks/useScreenLayout';
import { layout, spacing, typography, useAppTheme } from '@/theme';
import { ActionButton } from './ActionButton';

type Action = { label: string; onPress: () => void };

type Props = {
  message: string;
  /** Grafika nad komunikatem, np. przy pustej liście. */
  art?: number;
  isError?: boolean;
  action?: Action;
  secondaryAction?: Action;
  /** Komunikat zajmuje cały ekran, więc sam omija pasek boczny; w liście robi to lista. */
  fullScreen?: boolean;
};

/** Komunikat na środku ekranu albo pustej listy (błąd, brak wyników) z opcjonalnymi przyciskami. */
export function CenteredMessage({ message, art, isError = false, action, secondaryAction, fullScreen = false }: Props) {
  const { left, right } = useScreenLayout();
  const { colors } = useAppTheme();
  return (
    <View
      style={[
        layout.screen,
        layout.centeredContent,
        layout.horizontalPadding,
        { backgroundColor: colors.background, paddingVertical: spacing.large, gap: spacing.medium },
        fullScreen && { paddingLeft: left + spacing.large, paddingRight: right + spacing.large },
      ]}
    >
      {art !== undefined && (
        <Image source={art} contentFit="contain" accessible={false} style={{ alignSelf: 'center', width: 180, height: 150 }} />
      )}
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
