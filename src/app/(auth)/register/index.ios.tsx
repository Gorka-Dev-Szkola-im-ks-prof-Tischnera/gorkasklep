import { Section } from '@expo/ui/swift-ui';
import { isAxiosError } from 'axios';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Controller, useForm, type SubmitHandler } from 'react-hook-form';

import { API_URL, api, EMAIL_PATTERN, getErrorMessage } from '@/api/client';
import { FormActions, FormButton, FormScreen, FormTextField, Note } from '@/components/swiftui';
import { useT } from '@/i18n';

type RegisterValues = { email: string; password: string; confirmPassword: string };

/** 409 + „nie przeszło weryfikacji”: konto istnieje, ale e-mail nie jest potwierdzony. */
function isUnverifiedAccount(error: unknown): boolean {
  if (!isAxiosError<{ detail?: unknown }>(error) || error.response?.status !== 409) return false;
  const detail = error.response.data?.detail;
  return typeof detail === 'string' && detail.includes('weryfikacji');
}

export default function RegisterScreen() {
  const t = useT();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const submitLock = useRef(false);
  const { control, handleSubmit, getValues, formState: { errors, isSubmitting } } = useForm<RegisterValues>({
    defaultValues: { email: '', password: '', confirmPassword: '' },
    mode: 'onTouched',
  });

  const onSubmit: SubmitHandler<RegisterValues> = async ({ email, password }) => {
    if (submitLock.current) return;
    setServerError(null);
    if (!API_URL) {
      setServerError(t('errors.noApiUrl'));
      return;
    }
    const trimmedEmail = email.trim();
    submitLock.current = true;
    try {
      try {
        await api.post('/api/auth/register', { email: trimmedEmail, password });
      } catch (error) {
        if (!isUnverifiedAccount(error)) throw error;
        await api.post('/api/auth/register/new-otp', { email: trimmedEmail });
      }
      router.push({ pathname: '/register/otp', params: { email: trimmedEmail } });
    } catch (error) {
      setServerError(getErrorMessage(error, t('auth.signUpFailed')));
    } finally {
      submitLock.current = false;
    }
  };
  const submit = () => void handleSubmit(onSubmit)();

  return (
    <FormScreen>
      <Section header={<Note>{t('auth.enterNewDetails')}</Note>}>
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
              contentType="newPassword"
              error={errors.password?.message}
              onChange={field.onChange}
              onBlur={field.onBlur}
            />
          )}
        />
        <Controller
          control={control}
          name="confirmPassword"
          rules={{
            required: t('auth.confirmPassword'),
            validate: (value) => value === getValues('password') || t('password.mismatch'),
          }}
          render={({ field }) => (
            <FormTextField
              secure
              label={t('auth.repeatPassword')}
              contentType="newPassword"
              error={errors.confirmPassword?.message}
              onChange={field.onChange}
              onBlur={field.onBlur}
              onDone={submit}
            />
          )}
        />
      </Section>
      <FormActions error={serverError}>
        <FormButton
          label={isSubmitting ? t('common.sending') : t('auth.signUp')}
          busy={isSubmitting}
          enabled={!isSubmitting}
          onPress={submit}
        />
      </FormActions>
    </FormScreen>
  );
}
