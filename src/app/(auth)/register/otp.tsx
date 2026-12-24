import {
  Button,
  Column,
  Host,
  OutlinedTextField,
  Text,
  useNativeState,
} from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { API_URL, getErrorMessage } from '@/api/client';
import { CodeMaybeUsedError, confirmEmail, sendRegisterCode } from '@/api/emailCode';
import { ResendCodeButton } from '@/components/ResendCodeButton';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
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
  // Blokada synchroniczna: drugie szybkie tapnięcie przychodzi, zanim przycisk się wyłączy.
  const submitLock = useRef(false);

  // Rejestracja i OTP schodzą ze stosu, żeby „wstecz” z logowania nie wracało do kodu.
  const goToLogin = () => {
    router.dismissAll();
    router.push('/login');
  };

  const sendOTP = async () => {
    if (submitLock.current) return;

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

    submitLock.current = true;
    setIsSubmitting(true);

    try {
      await confirmEmail(login, code);

      Alert.alert('Gotowe', 'Kod OTP został zweryfikowany.');
      goToLogin();
    } catch (error) {
      if (error instanceof CodeMaybeUsedError) {
        Alert.alert(
          'Kod mógł już zadziałać',
          'Poprzednia próba mogła się udać, mimo że nie przyszła odpowiedź. Spróbuj się zalogować.',
          [
            { text: 'Zostań', style: 'cancel' },
            { text: 'Zaloguj się', onPress: goToLogin },
          ],
        );
        return;
      }
      Alert.alert('Błąd weryfikacji OTP', getErrorMessage(error, 'Nie udało się zweryfikować kodu'));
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