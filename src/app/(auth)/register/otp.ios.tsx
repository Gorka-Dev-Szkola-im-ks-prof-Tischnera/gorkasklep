import { Section } from '@expo/ui/swift-ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert } from 'react-native';

import { API_URL, getErrorMessage } from '@/api/client';
import { CodeMaybeUsedError, confirmEmail, sendRegisterCode } from '@/api/emailCode';
import { ResendCodeButton } from '@/components/ResendCodeButton';
import { FormActions, FormButton, FormScreen, FormTextField, Note } from '@/components/swiftui';
import { useT } from '@/i18n';

export default function OTP() {
  const t = useT();
  const params = useLocalSearchParams<{ email?: string | string[] }>();
  const email = Array.isArray(params.email) ? params.email[0] : params.email;
  const router = useRouter();

  const [text, setText] = useState('');
  const [codeError, setCodeError] = useState<string>();
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const lock = useRef(false);

  // Rejestracja i OTP schodzą ze stosu, żeby „wstecz” z logowania nie wracało do kodu.
  const goToLogin = () => {
    router.dismissAll();
    router.push('/login');
  };

  const verify = async () => {
    if (lock.current) return;
    const code = text.trim();
    setServerError(null);
    if (!/^[0-9]{6}$/.test(code)) {
      setCodeError(t('auth.codeSixDigits'));
      return;
    }
    if (!email || !API_URL) {
      setServerError(email ? t('errors.noApiUrl') : t('auth.emailMissingText'));
      return;
    }
    lock.current = true;
    setIsSubmitting(true);
    try {
      await confirmEmail(email, code);
      Alert.alert(t('common.done'), t('auth.emailConfirmed'));
      goToLogin();
    } catch (error) {
      if (error instanceof CodeMaybeUsedError) {
        Alert.alert(t('auth.codeMaybeUsed'), t('auth.codeMaybeUsedText'), [
          { text: t('auth.stay'), style: 'cancel' },
          { text: t('auth.signIn'), onPress: goToLogin },
        ]);
        return;
      }
      setServerError(getErrorMessage(error, t('auth.verifyCodeFailed')));
    } finally {
      lock.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <FormScreen>
      <Section
        title={t('auth.confirmEmail')}
        footer={
          <Note>
            {t('auth.codeEnterSentTo', { email: email ?? '' })}
          </Note>
        }
      >
        <FormTextField
          label={t('auth.code')}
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
          label={isSubmitting ? t('auth.verifying') : t('auth.confirmCode')}
          busy={isSubmitting}
          enabled={!isSubmitting}
          onPress={() => void verify()}
        />
        {email && <ResendCodeButton onSend={() => sendRegisterCode(email)} />}
      </FormActions>
    </FormScreen>
  );
}
