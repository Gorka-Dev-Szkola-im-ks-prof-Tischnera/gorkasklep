import { RNHostView } from '@expo/ui/swift-ui';
import { Image } from 'expo-image';
import type { ComponentProps } from 'react';

import { useT } from '@/i18n';
import type { GorkaButton as AndroidGorkaButton } from './GorkaButton';
import { FormButton } from './swiftui';

// gorka-mark.png ma 220×245; skalujemy proporcjonalnie, bez zmian w samym logo.
const MARK_WIDTH = 18;
const MARK_HEIGHT = (MARK_WIDTH * 245) / 220;

/** Szklany przycisk z logo GorkaAPI. Renderuj go wewnątrz `Host`. */
export function GorkaButton({
  onPress,
  label,
  busy = false,
  disabled = false,
}: ComponentProps<typeof AndroidGorkaButton>) {
  const t = useT();
  return (
    <FormButton
      kind="glass"
      label={label ?? t('auth.gorkaSignIn')}
      busy={busy}
      enabled={!busy && !disabled}
      onPress={onPress}
      icon={
        <RNHostView matchContents>
          <Image
            source={require('../../assets/images/gorka-mark.png')}
            contentFit="contain"
            accessible={false}
            pointerEvents="none"
            style={{ width: MARK_WIDTH, height: MARK_HEIGHT }}
          />
        </RNHostView>
      }
    />
  );
}
