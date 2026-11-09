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
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import {
    layout,
    spacing,
    typography,
    useAppTheme,
} from '../../theme';

export default function ForgotPassword() {
  const router = useRouter();
  const { scheme, colors } = useAppTheme();

  const email = useNativeState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const sendResetCode = async () => {
    if (isSubmitting) return;

    const emailValue = email.get().trim();
    const apiUrl = process.env.EXPO_PUBLIC_API_URL;

    if (!emailValue) {
      Alert.alert('Brak adresu e-mail', 'Wpisz adres e-mail.');
      return;
    }

    if (!apiUrl) {
      Alert.alert('Błąd konfiguracji', 'Brak EXPO_PUBLIC_API_URL.');
      return;
    }

    setIsSubmitting(true);

    try {
      await axios.post(`${apiUrl}/api/auth/reset-password?email=${encodeURIComponent(emailValue)}`);

      router.push({
        pathname: '/login/verify-otp',
        params: { email: emailValue },
      });
    } catch (error) {
      // eslint-disable-next-line import/no-named-as-default-member
      const detail = axios.isAxiosError<{ detail?: unknown }>(error)
        ? error.response?.data?.detail
        : undefined;

      Alert.alert(
        'Nie udało się wysłać kodu',
        typeof detail === 'string' && detail.trim()
          ? detail
          : 'Spróbuj ponownie.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Zresetuj hasło' }} />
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
              Zresetuj hasło
            </Text>

            <Text style={typography.body} color={colors.onSurfaceVariant}>
              Podaj adres e-mail przypisany do konta. Wyślemy na niego kod
              potrzebny do ustawienia nowego hasła.
            </Text>
          </Column>

          <OutlinedTextField
            value={email}
            enabled={!isSubmitting}
            singleLine
            keyboardOptions={{
              keyboardType: 'email',
              capitalization: 'none',
              autoCorrectEnabled: false,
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