import { CircularProgressIndicator, Image, OutlinedButton, Spacer, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth, size, width } from '@expo/ui/jetpack-compose/modifiers';

import { useT } from '@/i18n';

// gorka-mark.png ma 220×245; skalujemy proporcjonalnie, bez zmian w samym logo.
const MARK_WIDTH = 18;
const MARK_HEIGHT = (MARK_WIDTH * 245) / 220;

type Props = {
  onPress: () => void;
  /** Tekst przycisku; logo i styl zostają te same. */
  label?: string;
  /** Trwa logowanie: przycisk jest zablokowany, zamiast logo kręci się wskaźnik. */
  busy?: boolean;
  disabled?: boolean;
};

/** Zwykły Material 3 OutlinedButton z logo GorkaAPI. Renderuj go wewnątrz `<Host>`. */
export function GorkaButton({ onPress, label, busy = false, disabled = false }: Props) {
  const t = useT();
  return (
    <OutlinedButton enabled={!busy && !disabled} onClick={onPress} modifiers={[fillMaxWidth()]}>
      {busy ? (
        <CircularProgressIndicator strokeWidth={2} modifiers={[size(MARK_WIDTH, MARK_WIDTH)]} />
      ) : (
        <Image
          source={require('../../assets/images/gorka-mark.png')}
          contentDescription={null}
          modifiers={[size(MARK_WIDTH, MARK_HEIGHT)]}
        />
      )}
      <Spacer modifiers={[width(8)]} />
      <Text>{label ?? t('auth.gorkaSignIn')}</Text>
    </OutlinedButton>
  );
}
