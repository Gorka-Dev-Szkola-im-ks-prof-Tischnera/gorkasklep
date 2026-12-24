import { useSyncExternalStore } from 'react';
import { Alert } from 'react-native';

import { getOfflineReason, type OfflineReason, subscribeAuth } from '@/api/client';
import { signOut } from '@/api/session';
import { useReconnect } from '@/hooks/useReconnect';

import { CenteredMessage } from './CenteredMessage';

const MESSAGES: Record<OfflineReason, string> = {
  connecting: 'Łączenie z serwerem trwa dłużej niż zwykle.\n\nNie musisz logować się ponownie.',
  noConnection:
    'Brak połączenia z serwerem. Sprawdź internet.\n\n' +
    'Nie musisz logować się ponownie. Gdy połączenie wróci, aplikacja połączy się sama.',
  storage:
    'Nie udało się odczytać sesji zapisanej w telefonie. To nie jest problem z internetem.\n\n' +
    'Spróbuj ponownie. Jeśli to nie pomoże, wyloguj się i zaloguj jeszcze raz.',
};

function confirmSignOut() {
  Alert.alert(
    'Wylogować się tylko w aplikacji?',
    'Serwer się o tym nie dowie, więc ta sesja zostanie na liście „Twoje urządzenia”. Możesz ją tam usunąć po ponownym zalogowaniu.\n\n' +
      'Powiadomienia o wiadomościach mogą jeszcze przychodzić, dopóki nie otworzysz aplikacji z internetem.',
    [
      { text: 'Anuluj', style: 'cancel' },
      { text: 'Wyloguj się', style: 'destructive', onPress: () => void signOut() },
    ],
  );
}

/** Start bez połączenia: użytkownik jest zalogowany, ale nie ma jeszcze access tokenu (status `offline`). */
export function OfflineScreen() {
  const { connecting, retry } = useReconnect();
  const reason = useSyncExternalStore(subscribeAuth, getOfflineReason);
  return (
    <CenteredMessage
      message={MESSAGES[reason]}
      action={{ label: connecting ? 'Łączenie…' : 'Spróbuj ponownie', onPress: retry }}
      secondaryAction={{ label: 'Wyloguj się', onPress: confirmSignOut }}
    />
  );
}
