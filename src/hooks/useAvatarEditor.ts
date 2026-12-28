import { useRef, useState } from 'react';
import { Alert } from 'react-native';
import Toast from 'react-native-toast-message';

import { getAuthStatus } from '@/api/client';
import { deleteAvatar, getAvatarErrorMessage, uploadAvatar } from '@/api/user';
import { useT } from '@/i18n';
import { pickAvatar } from '@/utils/pickAvatar';

/** Zmiana i usuwanie własnego zdjęcia profilowego, wspólne dla Androida i iOS. */
export function useAvatarEditor() {
  const t = useT();
  const [busy, setBusy] = useState<'picking' | 'uploading' | 'deleting' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);

  const change = async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy('picking');
    setError(null);
    try {
      const uri = await pickAvatar().catch(() => {
        setError(t('photo.prepareFailedOther'));
        return null;
      });
      if (!uri) return;
      setBusy('uploading');
      await uploadAvatar(uri);
      Toast.show({ type: 'success', text1: t('profile.photoSaved') });
    } catch (err) {
      if (getAuthStatus() === 'signedIn') setError(getAvatarErrorMessage(err, t('profile.photoSendFailed')));
    } finally {
      lock.current = false;
      setBusy(null);
    }
  };

  const remove = async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy('deleting');
    setError(null);
    try {
      await deleteAvatar();
      Toast.show({ type: 'success', text1: t('profile.photoDeleted') });
    } catch (err) {
      if (getAuthStatus() === 'signedIn') setError(getAvatarErrorMessage(err, t('profile.photoDeleteFailed')));
    } finally {
      lock.current = false;
      setBusy(null);
    }
  };

  const confirmRemove = () => {
    Alert.alert(t('profile.photoDeleteAsk'), t('profile.photoDeleteInfo'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => void remove() },
    ]);
  };

  return { busy, error, change, confirmRemove };
}
