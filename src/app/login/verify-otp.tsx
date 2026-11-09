import {
    Button,
    Column,
    Host,
    OutlinedTextField,
    Text,
    useNativeState,
} from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import axios from 'axios';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import {
    layout,
    spacing,
    typography,
    useAppTheme,
} from '../../theme';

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

  const resetPassword = async () => {
    if (isSubmitting) return;

    const code = otpCode.get().trim();
    const newPassword = password.get();
    const confirmation = confirmPassword.get();
    const apiUrl = process.env.EXPO_PUBLIC_API_URL;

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

    if (newPassword !== confirmation) {
      Alert.alert('Hasła są różne', 'Sprawdź potwierdzenie hasła.');
      return;
    }

    if (!apiUrl) {
      Alert.alert('Błąd konfiguracji', 'Brak EXPO_PUBLIC_API_URL.');
      return;
    }

    setIsSubmitting(true);

    try {
      await axios.post(`${apiUrl}/api/auth/reset-password/verify`, {
        email,
        code,
        new_password: newPassword,
      });

      Alert.alert('Gotowe', 'Hasło zostało zmienione.');
      router.replace({ pathname: '/login', params: { login: email } });
    } catch (error) {
      // eslint-disable-next-line import/no-named-as-default-member
      const detail = axios.isAxiosError<{ detail?: unknown }>(error)
        ? error.response?.data?.detail
        : undefined;

      Alert.alert(
        'Nie udało się zmienić hasła',
        typeof detail === 'string' && detail.trim()
          ? detail
          : 'Sprawdź kod i spróbuj ponownie.',
      );
    } finally {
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
        </Column>
      </Host>
    </ScrollView>
  );
}