import { Button, Column, OutlinedTextField, Text, useNativeState } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { Host } from '@/components/ComposeHost';
import { API_URL, api, getErrorMessage } from '@/api/client';
import { useT } from '@/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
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

  const sendOTP = async () => {
    if (isSubmitting) return;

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

    setIsSubmitting(true);

    try {
      await api.post('/api/auth/verify-email', {
        email: login,
        code,
      });

      Alert.alert(t('common.done'), t('auth.emailConfirmed'));
      // Rejestracja i OTP schodzą ze stosu, żeby „wstecz” z logowania nie wracało do kodu.
      router.dismissAll();
      router.push('/login');
    } catch (error) {
      Alert.alert(t('auth.otpError'), getErrorMessage(error, t('auth.verifyCodeFailed')));
    } finally {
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
        </Column>
      </Host>
    </ScrollView>
  );
}