import {
    Button,
    Column,
    Host,
    Text,
    TextField,
    useNativeState
} from '@expo/ui/jetpack-compose';
import axios from 'axios';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';
import { useAppTheme } from '../../theme';

export default function OTP() {
  const { login: loginParam } = useLocalSearchParams<{
    login?: string | string[];
  }>();
  const router = useRouter();

  const login = Array.isArray(loginParam) ? loginParam[0] : loginParam;
  const { colors } = useAppTheme();
  const otpCode = useNativeState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const sendOTP = async () => {
    if (isSubmitting) return;

    const code = otpCode.get().trim();
    const apiUrl = process.env.EXPO_PUBLIC_API_URL;

    if (!login || !code) {
      Alert.alert('Brak danych', 'Podaj login i kod OTP.');
      return;
    }

    if (!apiUrl) {
      Alert.alert('Błąd konfiguracji', 'Brak EXPO_PUBLIC_API_URL.');
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await axios.post(`${apiUrl}/api/auth/verify-email`, {
        email: login,
        code: code,
      } 
      );
      console.log('OTP verification response:', response.data);
      Alert.alert('Gotowe', 'Kod OTP został zweryfikowany.');
      router.push({ pathname: '/login', params: { login } });
      // Tutaj dodaj przejście do kolejnego ekranu.
    } catch (error) {
      Alert.alert(
        'Błąd weryfikacji OTP',
        error instanceof Error
          ? error.message
          : 'Nie udało się połączyć z serwerem.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Host matchContents>
      <Column>
        <Text color={colors.onBackground}>
          Podaj kod OTP dla emaila
        </Text>

        <Text color={colors.onBackground}>{login ?? ''}</Text>

        <TextField value={otpCode} singleLine>
          <TextField.Label>
            <Text>Kod OTP</Text>
          </TextField.Label>
        </TextField>

        <Button
          enabled={!isSubmitting}
          onClick={() => void sendOTP()}
        >
          <Text>
            {isSubmitting ? 'Weryfikowanie…' : 'Zweryfikuj kod'}
          </Text>
        </Button>
      </Column>
    </Host>
  );
}