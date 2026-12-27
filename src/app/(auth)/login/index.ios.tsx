import { Section } from '@expo/ui/swift-ui';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Controller, useForm, type SubmitHandler } from 'react-hook-form';

import { API_URL, api, EMAIL_PATTERN, getErrorMessage, storeSession } from '@/api/client';
import { deviceInfo } from '@/api/session';
import { FormActions, FormButton, FormScreen, FormTextField, Note } from '@/components/swiftui';

type LoginFormValues = { email: string; password: string };

export default function LoginForm() {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const { control, handleSubmit, getValues, formState: { errors, isSubmitting } } = useForm<LoginFormValues>({
    defaultValues: { email: '', password: '' },
    mode: 'onTouched',
  });
  // Blokada przed podwójnym wysłaniem (tap + „Gotowe”), które tworzyło dwie sesje naraz.
  const submitLock = useRef(false);

  const onSubmit: SubmitHandler<LoginFormValues> = async ({ email, password }) => {
    if (submitLock.current) return;
    setServerError(null);
    if (!API_URL) {
      setServerError('Brak adresu API (EXPO_PUBLIC_API_URL). Zgłoś błąd do twórcy aplikacji.');
      return;
    }
    submitLock.current = true;
    try {
      const response = await api.post('/api/auth/login', { email: email.trim(), password, ...deviceInfo() });
      // Stack.Protected w _layout.tsx sam zdejmie ekrany logowania i pokaże ekran główny.
      await storeSession(response.data);
    } catch (err) {
      setServerError(getErrorMessage(err, 'Nie udało się zalogować'));
    } finally {
      submitLock.current = false;
    }
  };
  const submit = () => void handleSubmit(onSubmit)();

  return (
    <FormScreen>
      <Section header={<Note>Wpisz dane swojego konta.</Note>}>
        <Controller
          control={control}
          name="email"
          rules={{ required: 'Podaj email', pattern: { value: EMAIL_PATTERN, message: 'Podaj poprawny adres email' } }}
          render={({ field }) => (
            <FormTextField
              label="Email"
              keyboard="email-address"
              contentType="username"
              capitalization="never"
              error={errors.email?.message}
              onChange={field.onChange}
              onBlur={field.onBlur}
            />
          )}
        />
        <Controller
          control={control}
          name="password"
          rules={{ required: 'Podaj hasło', minLength: { value: 8, message: 'Minimum 8 znaków' } }}
          render={({ field }) => (
            <FormTextField
              secure
              label="Hasło"
              contentType="password"
              error={errors.password?.message}
              onChange={field.onChange}
              onBlur={field.onBlur}
              onDone={submit}
            />
          )}
        />
      </Section>
      <FormActions error={serverError}>
        <FormButton
          label={isSubmitting ? 'Logowanie…' : 'Zaloguj się'}
          busy={isSubmitting}
          enabled={!isSubmitting}
          onPress={submit}
        />
        <FormButton
          kind="plain"
          label="Nie pamiętasz hasła?"
          onPress={() => router.push({ pathname: '/login/send-otp', params: { email: getValues('email').trim() } })}
        />
      </FormActions>
    </FormScreen>
  );
}
