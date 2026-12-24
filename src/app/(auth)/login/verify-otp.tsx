import {
    Button,
    Column,
    Host,
    OutlinedTextField,
    Text,
    useNativeState,
} from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { API_URL, getAuthStatus, getErrorMessage } from '@/api/client';
import { CodeMaybeUsedError, sendResetCode, setNewPassword } from '@/api/emailCode';
import { checkNewPassword } from '@/api/password';
import { signOut } from '@/api/session';
import { ResendCodeButton } from '@/components/ResendCodeButton';
import { checkAccount } from '@/hooks/useAccountCheck';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import {
    layout,
    spacing,
    typography,
    useAppTheme,
} from '@/theme';

export default function ResetPassword() {
  const { email: emailParam } = useLocalSearchParams<{
    email?: string | string[];
  }>();

  const router = useRouter();
  const { scheme, colors } = useAppTheme();

  const email = Array.isArray(emailParam) ? emailParam[0] : emailParam;
  const otpCode = useNativeState('');
  const password = useNativeState('');
  const confirmPassword = useNativeState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Blokada synchroniczna: drugie szybkie tapnięcie przychodzi, zanim przycisk się wyłączy.
  const submitLock = useRef(false);

  const resetPassword = async () => {
    if (submitLock.current) return;

    const code = otpCode.get().trim();
    const newPassword = password.get();
    const confirmation = confirmPassword.get();

    if (!email) {
      Alert.alert(
        'Brak adresu e-mail',
        'Wróć do poprzedniego ekranu i wpisz adres e-mail.',
      );
      return;
    }

    if (!/^[0-9]{6}$/.test(code)) {
      Alert.alert('Nieprawidłowy kod', 'Wpisz 6-cyfrowy kod.');
      return;
    }

    if (!newPassword) {
      Alert.alert('Brak hasła', 'Wpisz nowe hasło.');
      return;
    }

    const passwordError = checkNewPassword(newPassword);
    if (passwordError) {
      Alert.alert('Nieprawidłowe hasło', passwordError);
      return;
    }

    if (newPassword !== confirmation) {
      Alert.alert('Hasła są różne', 'Sprawdź potwierdzenie hasła.');
      return;
    }

    if (!API_URL) {
      Alert.alert('Błąd konfiguracji', 'Brak EXPO_PUBLIC_API_URL.');
      return;
    }

    submitLock.current = true;
    setIsSubmitting(true);

    try {
      await setNewPassword(email, code, newPassword);

      if (getAuthStatus() === 'signedIn') {
        // Reset unieważnił wszystkie sesje, także tę. Po wylogowaniu guard sam pokaże ekran startowy.
        Alert.alert('Gotowe', 'Hasło zostało ustawione. Zaloguj się ponownie.');
        await signOut({ alreadyRevoked: true });
        return;
      }

      Alert.alert('Gotowe', 'Hasło zostało zmienione.');
      router.replace('/login');
    } catch (error) {
      if (error instanceof CodeMaybeUsedError) {
        const title = 'Hasło mogło zostać już zmienione';
        if (getAuthStatus() === 'signedIn') {
          Alert.alert(title, 'Jeśli tak się stało, zaraz poprosimy o ponowne zalogowanie. Jeśli nie, wyślij nowy kod.');
          // Udany reset unieważnił także tę sesję, więc to zapytanie samo wyloguje.
          void checkAccount({ force: true });
          return;
        }
        Alert.alert(
          title,
          'Poprzednia próba mogła się udać, mimo że nie przyszła odpowiedź. Spróbuj się zalogować nowym hasłem.',
          [
            { text: 'Zostań', style: 'cancel' },
            { text: 'Zaloguj się', onPress: () => router.replace('/login') },
          ],
        );
        return;
      }
      Alert.alert('Nie udało się zmienić hasła', getErrorMessage(error, 'Sprawdź kod i spróbuj ponownie'));
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={[layout.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={layout.screenContent}
      keyboardShouldPersistTaps="handled"
    >
      <View style={layout.sectionSpacer} />

      <Host
        colorScheme={scheme}
        style={layout.fullWidth}
        matchContents={{ horizontal: false, vertical: true }}
      >
        <Column
          modifiers={[fillMaxWidth()]}
          verticalArrangement={{ spacedBy: spacing.large }}
        >
          <Column
            modifiers={[fillMaxWidth()]}
            verticalArrangement={{ spacedBy: spacing.small }}
          >
            <Text style={typography.screenTitle} color={colors.onBackground}>
              Ustaw nowe hasło
            </Text>

            <Text style={typography.body} color={colors.onSurfaceVariant}>
              Wpisz kod wysłany na adres e-mail oraz nowe hasło.
            </Text>

            <Text style={typography.body} color={colors.onBackground}>
              {email ?? ''}
            </Text>
          </Column>

          <OutlinedTextField
            value={otpCode}
            enabled={!isSubmitting}
            singleLine
            keyboardOptions={{ keyboardType: 'number' }}
            modifiers={[fillMaxWidth()]}
          >
            <OutlinedTextField.Label>
              <Text>Kod weryfikacyjny</Text>
            </OutlinedTextField.Label>
          </OutlinedTextField>

          <OutlinedTextField
            value={password}
            enabled={!isSubmitting}
            singleLine
            visualTransformation="password"
            keyboardOptions={{
              keyboardType: 'password',
              autoCorrectEnabled: false,
            }}
            modifiers={[fillMaxWidth()]}
          >
            <OutlinedTextField.Label>
              <Text>Nowe hasło</Text>
            </OutlinedTextField.Label>
          </OutlinedTextField>

          <OutlinedTextField
            value={confirmPassword}
            enabled={!isSubmitting}
            singleLine
            visualTransformation="password"
            keyboardOptions={{
              keyboardType: 'password',
              autoCorrectEnabled: false,
            }}
            modifiers={[fillMaxWidth()]}
          >
            <OutlinedTextField.Label>
              <Text>Potwierdź nowe hasło</Text>
            </OutlinedTextField.Label>
          </OutlinedTextField>

          <Button
            enabled={!isSubmitting}
            onClick={() => void resetPassword()}
            modifiers={[fillMaxWidth()]}
          >
            <Text style={typography.body}>
              {isSubmitting ? 'Zapisywanie…' : 'Zmień hasło'}
            </Text>
          </Button>

          {email && <ResendCodeButton onSend={() => sendResetCode(email)} />}
        </Column>
      </Host>
    </ScrollView>
  );
}