
import {
  Button,
  Column,
  Host,
  OutlinedTextField,
  Text,
  useNativeState,
} from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { API_URL, api, EMAIL_PATTERN, getAuthStatus, getErrorMessage } from '@/api/client';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import {
  layout,
  spacing,
  typography,
  useAppTheme,
} from '@/theme';

export default function ForgotPassword() {
  const router = useRouter();
  const { scheme, colors } = useAppTheme();

  // Pobranie emaila przekazanego z ekranu logowania
  const params = useLocalSearchParams<{
    email?: string | string[];
  }>();

  const initialEmail = Array.isArray(params.email)
    ? params.email[0] ?? ''
    : params.email ?? '';

  // Natywny stan pola Jetpack Compose
  const email = useNativeState(initialEmail);

  // Zwykły stan Reacta
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Blokada synchroniczna: drugie szybkie tapnięcie przychodzi, zanim przycisk się wyłączy.
  const submitLock = useRef(false);

  const sendResetCode = async () => {
    if (submitLock.current) return;

    const emailValue = email.get().trim();

    if (!emailValue) {
      Alert.alert('Brak adresu e-mail', 'Wpisz adres e-mail.');
      return;
    }

    if (!EMAIL_PATTERN.test(emailValue)) {
      Alert.alert('Niepoprawny email', 'Podaj poprawny adres e-mail.');
      return;
    }

    if (!API_URL) {
      Alert.alert(
        'Błąd konfiguracji',
        'Brak EXPO_PUBLIC_API_URL.',
      );
      return;
    }

    submitLock.current = true;
    setIsSubmitting(true);

    try {
      await api.post('/api/auth/reset-password', { email: emailValue });

      router.push({
        // Zalogowany (konto bez hasła) otwiera ten ekran z ustawień; grupa (auth) jest dla niego niedostępna.
        pathname: getAuthStatus() === 'signedIn' ? '/settings/reset-password/verify' : '/login/verify-otp',
        params: {
          email: emailValue,
        },
      });
    } catch (error) {
      Alert.alert('Nie udało się wysłać kodu', getErrorMessage(error, 'Spróbuj ponownie'));
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Zresetuj hasło' }} />

      <ScrollView
        style={[
          layout.screen,
          { backgroundColor: colors.background },
        ]}
        contentContainerStyle={layout.screenContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={layout.sectionSpacer} />

        <Host
          colorScheme={scheme}
          style={layout.fullWidth}
          matchContents={{
            horizontal: false,
            vertical: true,
          }}
        >
          <Column
            modifiers={[fillMaxWidth()]}
            verticalArrangement={{
              spacedBy: spacing.large,
            }}
          >
            <Column
              modifiers={[fillMaxWidth()]}
              verticalArrangement={{
                spacedBy: spacing.small,
              }}
            >
              <Text
                style={typography.screenTitle}
                color={colors.onBackground}
              >
                Zresetuj hasło
              </Text>

              <Text
                style={typography.body}
                color={colors.onSurfaceVariant}
              >
                Podaj adres e-mail przypisany do konta.
                Wyślemy na niego kod potrzebny do ustawienia
                nowego hasła.
              </Text>
            </Column>

            <OutlinedTextField
              value={email}
              onValueChange={(value) => email.set(value)}
              enabled={!isSubmitting}
              singleLine
              keyboardOptions={{
                keyboardType: 'email',
                capitalization: 'none',
                autoCorrectEnabled: false,
                imeAction: 'done',
              }}
              modifiers={[fillMaxWidth()]}
            >
              <OutlinedTextField.Label>
                <Text>Adres e-mail</Text>
              </OutlinedTextField.Label>
            </OutlinedTextField>

            <Button
              enabled={!isSubmitting}
              onClick={() => void sendResetCode()}
              modifiers={[fillMaxWidth()]}
            >
              <Text style={typography.body}>
                {isSubmitting ? 'Wysyłanie…' : 'Wyślij kod'}
              </Text>
            </Button>
          </Column>
        </Host>
      </ScrollView>
    </>
  );
}
