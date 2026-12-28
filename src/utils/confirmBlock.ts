import { Alert } from 'react-native';
import Toast from 'react-native-toast-message';

import { getErrorMessage } from '@/api/client';
import { setBlocked } from '@/api/moderation';
import { translate } from '@/i18n';

/** Zmienia blokadę i pokazuje wynik. Zwraca, czy się udało. */
export async function changeBlock(userId: string, blocked: boolean): Promise<boolean> {
  try {
    await setBlocked(userId, blocked);
    Toast.show({ type: 'success', text1: blocked ? translate('block.blocked') : translate('block.unblocked') });
    return true;
  } catch (error) {
    Toast.show({
      type: 'error',
      text1: blocked ? translate('block.blockFailed') : translate('block.unblockFailed'),
      text2: getErrorMessage(error, translate('common.retry')),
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
export function confirmBlock({ userId, name, title, cancelLabel = translate('common.cancel') }: Options) {
  Alert.alert(
    title ?? translate('block.ask', { name }),
    translate('block.info'),
    [
      { text: cancelLabel, style: 'cancel' },
      {
        text: translate('block.block'),
        style: 'destructive',
        onPress: () => void changeBlock(userId, true),
      },
    ],
  );
}
