import { Alert } from 'react-native';

import { signOut } from '@/api/session';
import { useReconnect } from '@/hooks/useReconnect';

import { CenteredMessage } from './CenteredMessage';

function confirmSignOut() {
  Alert.alert(
    'Wylogować się bez połączenia?',
    'Serwer się o tym nie dowie, więc ta sesja zostanie na liście „Twoje urządzenia”. Możesz ją tam usunąć po ponownym zalogowaniu.',
    [
      { text: 'Anuluj', style: 'cancel' },
      { text: 'Wyloguj się', style: 'destructive', onPress: () => void signOut() },
    ],
  );
}

/** Start bez połączenia: użytkownik jest zalogowany, ale nie ma jeszcze access tokenu (status `offline`). */
export function OfflineScreen() {
  const { connecting, retry } = useReconnect();
  return (
    <CenteredMessage
      message={
        'Brak połączenia z serwerem. Sprawdź internet.\n\n' +
        'Nie musisz logować się ponownie. Gdy połączenie wróci, aplikacja połączy się sama.'
      }
      action={{ label: connecting ? 'Łączenie…' : 'Spróbuj ponownie', onPress: retry }}
      secondaryAction={{ label: 'Wyloguj się', onPress: confirmSignOut }}
    />
  );
}
