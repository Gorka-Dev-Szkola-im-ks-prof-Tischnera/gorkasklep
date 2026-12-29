import { OutlinedButton, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';

import { useResendCode } from '@/hooks/useResendCode';
import { typography, useAppTheme } from '@/theme';

type Props = {
  /** Prośba o nowy kod do serwera. */
  onSend: () => Promise<void>;
};

/** „Wyślij kod ponownie” z odliczaniem na ekranach, które otwierają się tuż po wysłaniu kodu. Wewnątrz `<Host>`. */
export function ResendCodeButton({ onSend }: Props) {
  const { colors } = useAppTheme();
  const { send, label, enabled, note } = useResendCode(onSend);
  return (
    <>
      <OutlinedButton enabled={enabled} onClick={() => void send()} modifiers={[fillMaxWidth()]}>
        <Text>{label}</Text>
      </OutlinedButton>
      {note && (
        <Text style={typography.body} color={colors.onSurfaceVariant}>
          {note}
        </Text>
      )}
    </>
  );
}
