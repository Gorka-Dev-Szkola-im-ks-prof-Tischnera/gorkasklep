import { useRef, useState } from 'react';
import { Alert } from 'react-native';
import Toast from 'react-native-toast-message';

import { getAuthStatus } from '@/api/client';
import { deleteAvatar, getAvatarErrorMessage, uploadAvatar } from '@/api/user';
import { pickAvatar } from '@/utils/pickAvatar';

/** Zmiana i usuwanie własnego zdjęcia profilowego, wspólne dla Androida i iOS. */
export function useAvatarEditor() {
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
        setError('Nie udało się przygotować zdjęcia. Wybierz inne.');
        return null;
      });
      if (!uri) return;
      setBusy('uploading');
      await uploadAvatar(uri);
      Toast.show({ type: 'success', text1: 'Zdjęcie zapisane' });
    } catch (err) {
      if (getAuthStatus() === 'signedIn') setError(getAvatarErrorMessage(err, 'Nie udało się wysłać zdjęcia'));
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
      Toast.show({ type: 'success', text1: 'Zdjęcie usunięte' });
    } catch (err) {
      if (getAuthStatus() === 'signedIn') setError(getAvatarErrorMessage(err, 'Nie udało się usunąć zdjęcia'));
    } finally {
      lock.current = false;
      setBusy(null);
    }
  };

  const confirmRemove = () => {
    Alert.alert('Usunąć zdjęcie?', 'Zamiast niego będzie widoczny domyślny awatar.', [
      { text: 'Anuluj', style: 'cancel' },
      { text: 'Usuń', style: 'destructive', onPress: () => void remove() },
    ]);
  };

  return { busy, error, change, confirmRemove };
}
