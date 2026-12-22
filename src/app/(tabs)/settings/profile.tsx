import { Button, Column, Host, LinearProgressIndicator, ListItem, OutlinedButton, Text } from '@expo/ui/jetpack-compose';
import { clickable, fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, ScrollView } from 'react-native';
import Toast from 'react-native-toast-message';

import { getAuthStatus } from '@/api/client';
import { mediaUrl } from '@/api/listings';
import { deleteAvatar, getAvatarErrorMessage, uploadAvatar } from '@/api/user';
import { Avatar } from '@/components/Avatar';
import { useAccountCheckOnFocus } from '@/hooks/useAccountCheck';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { layout, spacing, typography, useAppTheme } from '@/theme';
import { pickAvatar } from '@/utils/pickAvatar';

export default function ProfileScreen() {
  const { scheme, colors } = useAppTheme();
  const router = useRouter();
  const { email, avatarUrl, username, firstName, lastName, className } = useCurrentUser();
  const details = [
    { label: 'Nazwa użytkownika', value: username },
    { label: 'Imię', value: firstName },
    { label: 'Nazwisko', value: lastName },
    { label: 'Klasa', value: className },
  ].filter((item) => item.value);
  // Odświeża też dane profilu i zdjęcie (np. zmienione na innym urządzeniu).
  useAccountCheckOnFocus();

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

  return (
    <ScrollView
      style={[layout.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={[layout.screenContent, { paddingTop: spacing.large }]}
    >
      <Host colorScheme={scheme} matchContents={{ vertical: true }} style={layout.fullWidth}>
        <Column
          horizontalAlignment="center"
          verticalArrangement={{ spacedBy: spacing.medium }}
          modifiers={[fillMaxWidth()]}
        >
          <Avatar uri={avatarUrl ? mediaUrl(avatarUrl) : null} size={128} />
          {/* Konto bez danych profilu: pokazujemy chociaż e-mail. */}
          {details.length === 0 && email && <Text color={colors.onSurfaceVariant} style={typography.body}>{email}</Text>}

          {error && <Text color={colors.error}>{error}</Text>}
          {(busy === 'uploading' || busy === 'deleting') && <LinearProgressIndicator modifiers={[fillMaxWidth()]} />}

          <Button enabled={busy === null} modifiers={[fillMaxWidth()]} onClick={() => void change()}>
            <Text>{busy === 'uploading' ? 'Wysyłanie…' : 'Zmień zdjęcie'}</Text>
          </Button>
          {avatarUrl && (
            <OutlinedButton enabled={busy === null} modifiers={[fillMaxWidth()]} onClick={confirmRemove}>
              <Text color={colors.error}>{busy === 'deleting' ? 'Usuwanie…' : 'Usuń zdjęcie'}</Text>
            </OutlinedButton>
          )}

          <Column modifiers={[fillMaxWidth()]}>
            {details.map((item) => (
              <ListItem key={item.label} modifiers={[fillMaxWidth()]}>
                <ListItem.OverlineContent><Text>{item.label}</Text></ListItem.OverlineContent>
                <ListItem.HeadlineContent><Text>{item.value ?? ''}</Text></ListItem.HeadlineContent>
              </ListItem>
            ))}
            <ListItem modifiers={[fillMaxWidth(), clickable(() => router.push('/settings/change-password'))]}>
              <ListItem.HeadlineContent><Text>Zmień hasło</Text></ListItem.HeadlineContent>
              <ListItem.SupportingContent><Text>Wyloguje pozostałe urządzenia</Text></ListItem.SupportingContent>
              <ListItem.TrailingContent><Text>›</Text></ListItem.TrailingContent>
            </ListItem>
            <ListItem modifiers={[fillMaxWidth(), clickable(() => router.push('/settings/linked-accounts'))]}>
              <ListItem.HeadlineContent><Text>Połączone konta</Text></ListItem.HeadlineContent>
              <ListItem.SupportingContent><Text>Logowanie przez Google i GorkaAPI</Text></ListItem.SupportingContent>
              <ListItem.TrailingContent><Text>›</Text></ListItem.TrailingContent>
            </ListItem>
          </Column>
        </Column>
      </Host>
    </ScrollView>
  );
}
