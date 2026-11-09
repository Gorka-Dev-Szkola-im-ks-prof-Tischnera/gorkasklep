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

export default function OTP() {
  const { login: loginParam } = useLocalSearchParams<{
    login?: string | string[];
  }>();

  const router = useRouter();
  const { scheme, colors } = useAppTheme();

  const login = Array.isArray(loginParam) ? loginParam[0] : loginParam;
  const otpCode = useNativeState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const sendOTP = async () => {
    if (isSubmitting) return;

    const code = otpCode.get().trim();
    const apiUrl = process.env.EXPO_PUBLIC_API_URL;

    if (!login) {
      Alert.alert('Brak danych', 'Brakuje adresu e-mail.');
      return;
    }

    if (!/^[0-9]{6}$/.test(code)) {
      Alert.alert('Nieprawidłowy kod', 'Wpisz dokładnie 6 cyfr.');
      return;
    }

    if (!apiUrl) {
      Alert.alert('Błąd konfiguracji', 'Brak EXPO_PUBLIC_API_URL.');
      return;
    }

    setIsSubmitting(true);

    try {
      await axios.post(`${apiUrl}/api/auth/verify-email`, {
        email: login,
        code,
      });

      Alert.alert('Gotowe', 'Kod OTP został zweryfikowany.');
      router.push({ pathname: '/login', params: { login } });
    } catch (error) {
      // eslint-disable-next-line import/no-named-as-default-member
      const detail = axios.isAxiosError<{ detail?: unknown }>(error)
        ? error.response?.data?.detail
        : undefined;

      Alert.alert(
        'Błąd weryfikacji OTP',
        typeof detail === 'string' && detail.trim()
          ? detail
          : 'Nie udało się zweryfikować kodu.',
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
        </Column>
      </Host>
    </ScrollView>
  );
}