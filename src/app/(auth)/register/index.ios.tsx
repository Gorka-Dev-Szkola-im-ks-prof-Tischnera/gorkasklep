import { Section } from '@expo/ui/swift-ui';
import { isAxiosError } from 'axios';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Controller, useForm, type SubmitHandler } from 'react-hook-form';

import { API_URL, EMAIL_PATTERN, getErrorMessage } from '@/api/client';
import { registerAccount, sendRegisterCode } from '@/api/emailCode';
import { checkNewPassword } from '@/api/password';
import { InlineCaptcha } from '@/components/InlineCaptcha';
import { LegalConsentField } from '@/components/LegalConsentField';
import { FormActions, FormButton, FormScreen, FormTextField, Note } from '@/components/swiftui';
import { useLegalConsent } from '@/hooks/useLegalConsent';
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
  // Adres, na który poszedł kod: tyle widać po cofnięciu się z ekranu kodu.
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const consent = useLegalConsent();
  const submitLock = useRef(false);
  const { control, handleSubmit, getValues, reset, formState: { errors, isSubmitting } } = useForm<RegisterValues>({
    defaultValues: { email: '', password: '', confirmPassword: '' },
    mode: 'onTouched',
  });

  const goToOtp = (email: string) => router.push({ pathname: '/register/otp', params: { email } });

  const onSubmit: SubmitHandler<RegisterValues> = async ({ email, password }) => {
    if (submitLock.current) return;
    setServerError(null);
    if (!consent.check()) return;
    if (!API_URL) {
      setServerError(t('errors.noApiUrl'));
      return;
    }
    const trimmedEmail = email.trim();
    submitLock.current = true;
    try {
      try {
        await registerAccount(trimmedEmail, password);
      } catch (error) {
        if (!isUnverifiedAccount(error)) throw error;
        await sendRegisterCode(trimmedEmail);
      }
      setSubmittedEmail(trimmedEmail);
      goToOtp(trimmedEmail);
    } catch (error) {
      setServerError(getErrorMessage(error, t('auth.signUpFailed')));
    } finally {
      submitLock.current = false;
    }
  };
  const submit = () => void handleSubmit(onSubmit)();

  // Pola formularza powstaną od nowa i będą puste, więc zapamiętane wartości też czyścimy.
  const startOver = () => {
    reset();
    consent.reset();
    setSubmittedEmail(null);
  };

  if (submittedEmail) {
    return (
      <FormScreen>
        <Section>
          <Note tone="normal">{t('auth.finishWithCode', { email: submittedEmail })}</Note>
        </Section>
        <FormActions>
          <FormButton label={t('auth.enterCode')} onPress={() => goToOtp(submittedEmail)} />
          <FormButton kind="glass" label={t('auth.useOtherEmail')} onPress={startOver} />
        </FormActions>
      </FormScreen>
    );
  }

  return (
    <FormScreen>
      <Section header={<Note>{t('auth.enterNewDetails')}</Note>}>
        <Controller
          control={control}
          name="email"
          rules={{
            required: t('auth.emailRequired'),
            // Klawiatura potrafi dodać spację na końcu; wysyłamy adres już bez niej.
            validate: (value) => EMAIL_PATTERN.test(value.trim()) || t('auth.emailInvalid'),
          }}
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
          rules={{ required: t('auth.passwordRequired'), validate: (value) => checkNewPassword(value) ?? true }}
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
      <LegalConsentField consent={consent} />
      <InlineCaptcha action="register" />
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
