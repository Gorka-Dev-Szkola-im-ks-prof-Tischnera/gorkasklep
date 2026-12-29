import { useSyncExternalStore } from 'react';
import { Alert } from 'react-native';

import { getOfflineReason, type OfflineReason, subscribeAuth } from '@/api/client';
import { signOut } from '@/api/session';
import { useReconnect } from '@/hooks/useReconnect';
import { type PlainMessageKey, translate, useT } from '@/i18n';

import { CenteredMessage } from './CenteredMessage';

const MESSAGES: Record<OfflineReason, PlainMessageKey> = {
  connecting: 'offline.connecting',
  noConnection: 'offline.noConnection',
  storage: 'offline.storage',
};

function confirmSignOut() {
  Alert.alert(translate('offline.signOutTitle'), translate('offline.signOutText'), [
    { text: translate('common.cancel'), style: 'cancel' },
    { text: translate('auth.signOut'), style: 'destructive', onPress: () => void signOut() },
  ]);
}

/** Start bez połączenia: użytkownik jest zalogowany, ale nie ma jeszcze access tokenu (status `offline`). */
export function OfflineScreen() {
  const t = useT();
  const { connecting, retry } = useReconnect();
  const reason = useSyncExternalStore(subscribeAuth, getOfflineReason);
  return (
    <CenteredMessage
      fullScreen
      message={t(MESSAGES[reason])}
      action={{ label: connecting ? t('common.connecting') : t('common.retry'), onPress: retry }}
      secondaryAction={{ label: t('auth.signOut'), onPress: confirmSignOut }}
    />
  );
}
