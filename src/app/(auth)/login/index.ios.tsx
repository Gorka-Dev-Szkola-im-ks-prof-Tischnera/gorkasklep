import { Section } from '@expo/ui/swift-ui';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Controller, useForm, type SubmitHandler } from 'react-hook-form';

import { API_URL, api, EMAIL_PATTERN, getErrorMessage, storeSession } from '@/api/client';
import { deviceInfo } from '@/api/session';
import { FormActions, FormButton, FormScreen, FormTextField, Note } from '@/components/swiftui';
import { useT } from '@/i18n';

type LoginFormValues = { email: string; password: string };

export default function LoginForm() {
  const t = useT();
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
      setServerError(t('errors.noApiUrl'));
      return;
    }
    submitLock.current = true;
    try {
      const response = await api.post('/api/auth/login', { email: email.trim(), password, ...deviceInfo() });
      // Stack.Protected w _layout.tsx sam zdejmie ekrany logowania i pokaże ekran główny.
      await storeSession(response.data);
    } catch (err) {
      setServerError(getErrorMessage(err, t('auth.signInFailed')));
    } finally {
      submitLock.current = false;
    }
  };
  const submit = () => void handleSubmit(onSubmit)();

  return (
    <FormScreen>
      <Section header={<Note>{t('auth.enterDetails')}</Note>}>
        <Controller
          control={control}
          name="email"
          rules={{ required: t('auth.emailRequired'), pattern: { value: EMAIL_PATTERN, message: t('auth.emailInvalid') } }}
          render={({ field }) => (
            <FormTextField
              label={t('auth.email')}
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
          rules={{ required: t('auth.passwordRequired'), minLength: { value: 8, message: t('password.min', { min: 8 }) } }}
          render={({ field }) => (
            <FormTextField
              secure
              label={t('auth.password')}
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
          label={isSubmitting ? t('auth.signingIn') : t('auth.signIn')}
          busy={isSubmitting}
          enabled={!isSubmitting}
          onPress={submit}
        />
        <FormButton
          kind="plain"
          label={t('auth.forgotPassword')}
          onPress={() => router.push({ pathname: '/login/send-otp', params: { email: getValues('email').trim() } })}
        />
      </FormActions>
    </FormScreen>
  );
}
