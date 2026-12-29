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
import { useT } from '@/i18n';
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
  const t = useT();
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
      Alert.alert(t('auth.dataMissing'), t('auth.emailMissingText'));
      return;
    }

    if (!/^[0-9]{6}$/.test(code)) {
      Alert.alert(t('auth.codeInvalid'), t('auth.codeSixDigits'));
      return;
    }

    if (!API_URL) {
      Alert.alert(t('errors.config'), t('errors.noApiUrl'));
      return;
    }

    submitLock.current = true;
    setIsSubmitting(true);

    try {
      await confirmEmail(login, code);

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
      Alert.alert(t('auth.otpError'), getErrorMessage(error, t('auth.verifyCodeFailed')));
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
              {t('auth.confirmEmail')}
            </Text>

            <Text
              style={typography.body}
              color={colors.onSurfaceVariant}
            >
              {t('auth.codeSentToLabel')}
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
              {t('auth.codeNotReceived')}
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
              <Text>{t('auth.code')}</Text>
            </OutlinedTextField.Label>
          </OutlinedTextField>

          <Button
            enabled={!isSubmitting}
            onClick={() => void sendOTP()}
            modifiers={[fillMaxWidth()]}
          >
            <Text style={typography.body}>
              {isSubmitting ? t('auth.verifying') : t('auth.confirmCode')}
            </Text>
          </Button>

          {login && <ResendCodeButton onSend={() => sendRegisterCode(login)} />}
        </Column>
      </Host>
    </ScrollView>
  );
}