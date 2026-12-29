import { Section } from '@expo/ui/swift-ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert } from 'react-native';

import { API_URL, getAuthStatus, getErrorMessage } from '@/api/client';
import { CodeMaybeUsedError, sendResetCode, setNewPassword } from '@/api/emailCode';
import { checkNewPassword } from '@/api/password';
import { signOut } from '@/api/session';
import { ResendCodeButton } from '@/components/ResendCodeButton';
import { FormActions, FormButton, FormScreen, FormTextField, Note } from '@/components/swiftui';
import { checkAccount } from '@/hooks/useAccountCheck';
import { useT } from '@/i18n';

type Field = 'code' | 'password' | 'confirmation';

export default function ResetPassword() {
  const t = useT();
  const params = useLocalSearchParams<{ email?: string | string[] }>();
  const email = Array.isArray(params.email) ? params.email[0] : params.email;
  const router = useRouter();

  const [values, setValues] = useState<Record<Field, string>>({ code: '', password: '', confirmation: '' });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const lock = useRef(false);

  const change = (name: Field) => (text: string) => {
    setValues((current) => ({ ...current, [name]: text }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  };

  const resetPassword = async () => {
    if (lock.current) return;
    const code = values.code.trim();
    const found: Partial<Record<Field, string>> = {};
    if (!/^[0-9]{6}$/.test(code)) found.code = t('auth.codeSixDigits');
    const passwordError = values.password ? checkNewPassword(values.password) : t('password.newRequired');
    if (passwordError) found.password = passwordError;
    else if (values.password !== values.confirmation) found.confirmation = t('password.mismatch');
    setErrors(found);
    setServerError(null);
    if (Object.keys(found).length > 0) return;
    if (!email) {
      setServerError(t('auth.emailGoBack'));
      return;
    }
    if (!API_URL) {
      setServerError(t('errors.noApiUrl'));
      return;
    }

    lock.current = true;
    setIsSubmitting(true);
    try {
      await setNewPassword(email, code, values.password);
      if (getAuthStatus() === 'signedIn') {
        // Reset unieważnił wszystkie sesje, także tę. Po wylogowaniu guard sam pokaże ekran startowy.
        Alert.alert(t('common.done'), t('password.setSignIn'));
        await signOut({ alreadyRevoked: true });
        return;
      }
      Alert.alert(t('common.done'), t('password.changedText'));
      router.replace('/login');
    } catch (error) {
      if (error instanceof CodeMaybeUsedError) {
        if (getAuthStatus() === 'signedIn') {
          Alert.alert(t('password.maybeChanged'), t('password.maybeChangedSession'));
          // Udany reset unieważnił także tę sesję, więc to zapytanie samo wyloguje.
          void checkAccount({ force: true });
          return;
        }
        Alert.alert(t('password.maybeChanged'), t('password.maybeChangedSignIn'), [
          { text: t('auth.stay'), style: 'cancel' },
          { text: t('auth.signIn'), onPress: () => router.replace('/login') },
        ]);
        return;
      }
      setServerError(getErrorMessage(error, t('password.changeFailedCode')));
    } finally {
      lock.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <FormScreen>
      <Section title={t('auth.codeFromEmail')} footer={<Note>{t('auth.codeSentTo', { email: email ?? '' })}</Note>}>
        <FormTextField
          label={t('auth.code')}
          keyboard="numeric"
          contentType="oneTimeCode"
          capitalization="never"
          enabled={!isSubmitting}
          error={errors.code}
          onChange={change('code')}
        />
      </Section>
      <Section title={t('password.new')}>
        <FormTextField
          secure
          label={t('password.new')}
          contentType="newPassword"
          enabled={!isSubmitting}
          error={errors.password}
          onChange={change('password')}
        />
        <FormTextField
          secure
          label={t('password.repeatNew')}
          contentType="newPassword"
          enabled={!isSubmitting}
          error={errors.confirmation}
          onChange={change('confirmation')}
          onDone={() => void resetPassword()}
        />
      </Section>
      <FormActions error={serverError}>
        <FormButton
          label={isSubmitting ? t('common.saving') : t('password.change')}
          busy={isSubmitting}
          enabled={!isSubmitting}
          onPress={() => void resetPassword()}
        />
        {email && <ResendCodeButton onSend={() => sendResetCode(email)} />}
      </FormActions>
    </FormScreen>
  );
}
