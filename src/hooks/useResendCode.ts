import { useEffect, useRef, useState } from 'react';
import Toast from 'react-native-toast-message';

import { getErrorMessage } from '@/api/client';
import { translate, useT } from '@/i18n';

// Częściej backend nie wysyła maila, tylko odpowiada tak samo jak po wysłaniu (RESEND_COOLDOWN_SECONDS).
const PAUSE_MS = 60_000;

/** Stan przycisku „Wyślij kod ponownie” z odliczaniem. `onSend` prosi serwer o nowy kod. */
export function useResendCode(onSend: () => Promise<void>) {
  const t = useT();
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
      Toast.show({ type: 'success', text1: translate('auth.resendRequested'), text2: translate('auth.checkInbox') });
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: translate('auth.sendCodeFailed'),
        text2: getErrorMessage(error, translate('common.retry')),
      });
    } finally {
      lock.current = false;
      setIsSending(false);
    }
  };

  let label = t('auth.resendCode');
  if (isSending) label = t('common.sending');
  else if (secondsLeft > 0) label = t('auth.resendCodeIn', { seconds: secondsLeft });

  return {
    send,
    label,
    isSending,
    enabled: !isSending && secondsLeft === 0,
    // Ponad limit (MAX_CODES_PER_HOUR) backend też odpowiada, jakby wysłał, więc aplikacja się o nim nie dowie.
    note: resent ? t('auth.resendLimit') : null,
  };
}
