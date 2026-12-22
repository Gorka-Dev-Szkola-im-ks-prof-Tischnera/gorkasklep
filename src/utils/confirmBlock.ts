import { Alert } from 'react-native';
import Toast from 'react-native-toast-message';

import { getErrorMessage } from '@/api/client';
import { setBlocked } from '@/api/moderation';

/** Zmienia blokadę i pokazuje wynik. Zwraca, czy się udało. */
export async function changeBlock(userId: string, blocked: boolean): Promise<boolean> {
  try {
    await setBlocked(userId, blocked);
    Toast.show({ type: 'success', text1: blocked ? 'Zablokowano' : 'Odblokowano' });
    return true;
  } catch (error) {
    Toast.show({
      type: 'error',
      text1: blocked ? 'Nie udało się zablokować' : 'Nie udało się odblokować',
      text2: getErrorMessage(error, 'Spróbuj ponownie'),
    });
    return false;
  }
}

type Options = {
  userId: string;
  /** Nick do pokazania. */
  name: string;
  title?: string;
  cancelLabel?: string;
};

/** Pyta o potwierdzenie i blokuje osobę. */
export function confirmBlock({ userId, name, title, cancelLabel = 'Anuluj' }: Options) {
  Alert.alert(
    title ?? `Zablokować: ${name}?`,
    'Nie będziecie mogli do siebie pisać. Blokadę możesz zdjąć w zakładce Konto → Zablokowani.',
    [
      { text: cancelLabel, style: 'cancel' },
      {
        text: 'Zablokuj',
        style: 'destructive',
        onPress: () => void changeBlock(userId, true),
      },
    ],
  );
}
