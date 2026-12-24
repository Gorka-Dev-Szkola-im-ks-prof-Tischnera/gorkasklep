import {
  Button,
  Column,
  Host,
  OutlinedTextField,
  Text,
  useNativeState,
} from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { API_URL, api, getErrorMessage } from '@/api/client';
import { sendRegisterCode } from '@/api/emailCode';
import { ResendCodeButton } from '@/components/ResendCodeButton';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import {
  layout,
  spacing,
  typography,
  useAppTheme,
} from '@/theme';

export default function OTP() {
  const { email: loginParam } = useLocalSearchParams<{
    email?: string | string[];
  }>();

  const router = useRouter();
  const { scheme, colors } = useAppTheme();

  const login = Array.isArray(loginParam) ? loginParam[0] : loginParam;
  const otpCode = useNativeState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const sendOTP = async () => {
    if (isSubmitting) return;

    const code = otpCode.get().trim();

    if (!login) {
      Alert.alert('Brak danych', 'Brakuje adresu e-mail.');
      return;
    }

    if (!/^[0-9]{6}$/.test(code)) {
      Alert.alert('Nieprawidłowy kod', 'Wpisz dokładnie 6 cyfr.');
      return;
    }

    if (!API_URL) {
      Alert.alert('Błąd konfiguracji', 'Brak EXPO_PUBLIC_API_URL.');
      return;
    }

    setIsSubmitting(true);

    try {
      await api.post('/api/auth/verify-email', {
        email: login,
        code,
      });

      Alert.alert('Gotowe', 'Kod OTP został zweryfikowany.');
      // Rejestracja i OTP schodzą ze stosu, żeby „wstecz” z logowania nie wracało do kodu.
      router.dismissAll();
      router.push('/login');
    } catch (error) {
      Alert.alert('Błąd weryfikacji OTP', getErrorMessage(error, 'Nie udało się zweryfikować kodu'));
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
            <Text
              style={typography.screenTitle}
              color={colors.onBackground}
            >
              Potwierdź e-mail
            </Text>

            <Text
              style={typography.body}
              color={colors.onSurfaceVariant}
            >
              Wpisz 6-cyfrowy kod wysłany na adres
            </Text>

            <Text
              style={typography.body}
              color={colors.onBackground}
            >
              {login ?? ''}
            </Text>
            <Text
              style={typography.body}
              color={colors.onSurfaceVariant}
            >
              Jeśli nie otrzymałeś kodu, sprawdź folder SPAM lub wyślij go ponownie.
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

          <Button
            enabled={!isSubmitting}
            onClick={() => void sendOTP()}
            modifiers={[fillMaxWidth()]}
          >
            <Text style={typography.body}>
              {isSubmitting ? 'Weryfikowanie…' : 'Potwierdź kod'}
            </Text>
          </Button>

          {login && <ResendCodeButton onSend={() => sendRegisterCode(login)} />}
        </Column>
      </Host>
    </ScrollView>
  );
}