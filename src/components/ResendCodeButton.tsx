import { OutlinedButton, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { useEffect, useRef, useState } from 'react';
import Toast from 'react-native-toast-message';

import { getErrorMessage } from '@/api/client';
import { typography, useAppTheme } from '@/theme';

// Częściej backend nie wysyła maila, tylko odpowiada tak samo jak po wysłaniu (RESEND_COOLDOWN_SECONDS).
const PAUSE_MS = 60_000;

type Props = {
  /** Prośba o nowy kod do serwera. */
  onSend: () => Promise<void>;
};

/** „Wyślij kod ponownie” z odliczaniem na ekranach, które otwierają się tuż po wysłaniu kodu. Wewnątrz `<Host>`. */
export function ResendCodeButton({ onSend }: Props) {
  const { colors } = useAppTheme();
  // Godzina, a nie licznik: zegary JS stoją, gdy ktoś wyjdzie do poczty po kod.
  const [availableAt, setAvailableAt] = useState(() => Date.now() + PAUSE_MS);
  const [now, setNow] = useState(() => Date.now());
  const [isSending, setIsSending] = useState(false);
  const [resent, setResent] = useState(false);
  const lock = useRef(false);
  const secondsLeft = Math.max(0, Math.ceil((availableAt - now) / 1000));

  useEffect(() => {
    if (secondsLeft === 0) return;
    const timer = setTimeout(() => {
      const time = Date.now();
      setNow(time);
      // Telefon cofnął zegar (np. sam poprawił godzinę): bez tego odliczanie trwałoby godzinami.
      setAvailableAt((at) => Math.min(at, time + PAUSE_MS));
    }, 1000);
    return () => clearTimeout(timer);
  }, [now, secondsLeft]);

  const send = async () => {
    if (lock.current) return;
    lock.current = true;
    setIsSending(true);
    try {
      await onSend();
      setNow(Date.now());
      setAvailableAt(Date.now() + PAUSE_MS);
      setResent(true);
      Toast.show({ type: 'success', text1: 'Poprosiliśmy o nowy kod', text2: 'Sprawdź pocztę, także folder SPAM.' });
    } catch (error) {
      Toast.show({ type: 'error', text1: 'Nie udało się wysłać kodu', text2: getErrorMessage(error, 'Spróbuj ponownie') });
    } finally {
      lock.current = false;
      setIsSending(false);
    }
  };

  return (
    <>
      <OutlinedButton
        enabled={!isSending && secondsLeft === 0}
        onClick={() => void send()}
        modifiers={[fillMaxWidth()]}
      >
        <Text>
          {isSending ? 'Wysyłanie…' : secondsLeft > 0 ? `Wyślij kod ponownie za ${secondsLeft} s` : 'Wyślij kod ponownie'}
        </Text>
      </OutlinedButton>
      {/* Ponad limit (MAX_CODES_PER_HOUR) backend też odpowiada, jakby wysłał, więc aplikacja się o nim nie dowie. */}
      {resent && (
        <Text style={typography.body} color={colors.onSurfaceVariant}>
          W ciągu godziny wysyłamy najwyżej 5 kodów. Jeśli żaden nie przychodzi, spróbuj za godzinę.
        </Text>
      )}
    </>
  );
}
