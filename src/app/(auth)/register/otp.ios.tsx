import { Section } from '@expo/ui/swift-ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert } from 'react-native';

import { API_URL, api, getErrorMessage } from '@/api/client';
import { FormActions, FormButton, FormScreen, FormTextField, Note } from '@/components/swiftui';

export default function OTP() {
  const params = useLocalSearchParams<{ email?: string | string[] }>();
  const email = Array.isArray(params.email) ? params.email[0] : params.email;
  const router = useRouter();

  const [text, setText] = useState('');
  const [codeError, setCodeError] = useState<string>();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const lock = useRef(false);

  const verify = async () => {
    if (lock.current) return;
    const code = text.trim();
    setServerError(null);
    if (!/^[0-9]{6}$/.test(code)) {
      setCodeError('Wpisz dokładnie 6 cyfr');
      return;
    }
    if (!email || !API_URL) {
      setServerError(email ? 'Brak adresu API (EXPO_PUBLIC_API_URL).' : 'Brakuje adresu e-mail.');
      return;
    }
    lock.current = true;
    setIsSubmitting(true);
    try {
      await api.post('/api/auth/verify-email', { email, code });
      Alert.alert('Gotowe', 'Adres e-mail został potwierdzony. Możesz się zalogować.');
      // Rejestracja i OTP schodzą ze stosu, żeby „wstecz” z logowania nie wracało do kodu.
      router.dismissAll();
      router.push('/login');
    } catch (error) {
      setServerError(getErrorMessage(error, 'Nie udało się zweryfikować kodu'));
    } finally {
      lock.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <FormScreen>
      <Section
        title="Potwierdź e-mail"
        footer={
          <Note>
            {`Wpisz 6-cyfrowy kod wysłany na adres ${email ?? ''}. Jeśli go nie widzisz, sprawdź folder SPAM.`}
          </Note>
        }
      >
        <FormTextField
          label="Kod weryfikacyjny"
          keyboard="numeric"
          contentType="oneTimeCode"
          capitalization="never"
          enabled={!isSubmitting}
          error={codeError}
          onChange={(value) => {
            setText(value);
            setCodeError(undefined);
          }}
          onDone={() => void verify()}
        />
      </Section>
      <FormActions error={serverError}>
        <FormButton
          label={isSubmitting ? 'Weryfikowanie…' : 'Potwierdź kod'}
          busy={isSubmitting}
          enabled={!isSubmitting}
          onPress={() => void verify()}
        />
      </FormActions>
    </FormScreen>
  );
}
