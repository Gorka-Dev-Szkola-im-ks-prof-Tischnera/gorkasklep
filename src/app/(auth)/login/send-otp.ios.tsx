import { Section } from '@expo/ui/swift-ui';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';

import { API_URL, api, EMAIL_PATTERN, getAuthStatus, getErrorMessage } from '@/api/client';
import { FormActions, FormButton, FormScreen, FormTextField, Note } from '@/components/swiftui';

export default function ForgotPassword() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string | string[] }>();
  const initialEmail = (Array.isArray(params.email) ? params.email[0] : params.email) ?? '';

  const [email, setEmail] = useState(initialEmail);
  const [fieldError, setFieldError] = useState<string>();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const lock = useRef(false);

  const sendResetCode = async () => {
    if (lock.current) return;
    const value = email.trim();
    setServerError(null);
    if (!EMAIL_PATTERN.test(value)) {
      setFieldError(value ? 'Podaj poprawny adres e-mail' : 'Wpisz adres e-mail');
      return;
    }
    if (!API_URL) {
      setServerError('Brak adresu API (EXPO_PUBLIC_API_URL).');
      return;
    }
    lock.current = true;
    setIsSubmitting(true);
    try {
      await api.post('/api/auth/reset-password', { email: value });
      router.push({
        // Zalogowany (konto bez hasła) otwiera ten ekran z ustawień; grupa (auth) jest dla niego niedostępna.
        pathname: getAuthStatus() === 'signedIn' ? '/settings/reset-password/verify' : '/login/verify-otp',
        params: { email: value },
      });
    } catch (error) {
      setServerError(getErrorMessage(error, 'Nie udało się wysłać kodu'));
    } finally {
      lock.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Zresetuj hasło' }} />
      <FormScreen>
        <Section
          footer={
            <Note>
              Podaj adres e-mail przypisany do konta. Wyślemy na niego kod potrzebny do ustawienia nowego hasła.
            </Note>
          }
        >
          <FormTextField
            label="Adres e-mail"
            initialValue={initialEmail}
            keyboard="email-address"
            contentType="emailAddress"
            capitalization="never"
            enabled={!isSubmitting}
            error={fieldError}
            onChange={(text) => {
              setEmail(text);
              setFieldError(undefined);
            }}
            onDone={() => void sendResetCode()}
          />
        </Section>
        <FormActions error={serverError}>
          <FormButton
            label={isSubmitting ? 'Wysyłanie…' : 'Wyślij kod'}
            busy={isSubmitting}
            enabled={!isSubmitting}
            onPress={() => void sendResetCode()}
          />
        </FormActions>
      </FormScreen>
    </>
  );
}
