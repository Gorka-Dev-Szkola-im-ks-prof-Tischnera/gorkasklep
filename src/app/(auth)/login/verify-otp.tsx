import {
    Button,
    Column,
    Host,
    OutlinedTextField,
    Text,
    useNativeState,
} from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { API_URL, getAuthStatus, getErrorMessage } from '@/api/client';
import { CodeMaybeUsedError, sendResetCode, setNewPassword } from '@/api/emailCode';
import { checkNewPassword } from '@/api/password';
import { signOut } from '@/api/session';
import { ResendCodeButton } from '@/components/ResendCodeButton';
import { checkAccount } from '@/hooks/useAccountCheck';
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

export default function ResetPassword() {
  const t = useT();
  const { email: emailParam } = useLocalSearchParams<{
    email?: string | string[];
  }>();

  const router = useRouter();
  const { scheme, colors } = useAppTheme();

  const email = Array.isArray(emailParam) ? emailParam[0] : emailParam;
  const otpCode = useNativeState('');
  const password = useNativeState('');
  const confirmPassword = useNativeState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Blokada synchroniczna: drugie szybkie tapnięcie przychodzi, zanim przycisk się wyłączy.
  const submitLock = useRef(false);

  const resetPassword = async () => {
    if (submitLock.current) return;

    const code = otpCode.get().trim();
    const newPassword = password.get();
    const confirmation = confirmPassword.get();

    if (!email) {
      Alert.alert(
        t('auth.emailMissing'),
        t('auth.emailGoBack'),
      );
      return;
    }

    if (!/^[0-9]{6}$/.test(code)) {
      Alert.alert(t('auth.codeInvalid'), t('auth.codeSixDigits'));
      return;
    }

    if (!newPassword) {
      Alert.alert(t('password.missing'), t('password.newRequired'));
      return;
    }

    const passwordError = checkNewPassword(newPassword);
    if (passwordError) {
      Alert.alert(t('password.invalidTitle'), passwordError);
      return;
    }

    if (newPassword !== confirmation) {
      Alert.alert(t('password.mismatchTitle'), t('password.checkRepeat'));
      return;
    }

    if (!API_URL) {
      Alert.alert(t('errors.config'), t('errors.noApiUrl'));
      return;
    }

    submitLock.current = true;
    setIsSubmitting(true);

    try {
      await setNewPassword(email, code, newPassword);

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
      Alert.alert(t('password.changeFailed'), getErrorMessage(error, t('password.checkCode')));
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
            <Text style={typography.screenTitle} color={colors.onBackground}>
              {t('password.setNew')}
            </Text>

            <Text style={typography.body} color={colors.onSurfaceVariant}>
              {t('password.enterCodeAndNew')}
            </Text>

            <Text style={typography.body} color={colors.onBackground}>
              {email ?? ''}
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

          <OutlinedTextField
            value={password}
            enabled={!isSubmitting}
            singleLine
            visualTransformation="password"
            keyboardOptions={{
              keyboardType: 'password',
              autoCorrectEnabled: false,
            }}
            modifiers={[fillMaxWidth()]}
          >
            <OutlinedTextField.Label>
              <Text>{t('password.new')}</Text>
            </OutlinedTextField.Label>
          </OutlinedTextField>

          <OutlinedTextField
            value={confirmPassword}
            enabled={!isSubmitting}
            singleLine
            visualTransformation="password"
            keyboardOptions={{
              keyboardType: 'password',
              autoCorrectEnabled: false,
            }}
            modifiers={[fillMaxWidth()]}
          >
            <OutlinedTextField.Label>
              <Text>{t('password.repeatNew')}</Text>
            </OutlinedTextField.Label>
          </OutlinedTextField>

          <Button
            enabled={!isSubmitting}
            onClick={() => void resetPassword()}
            modifiers={[fillMaxWidth()]}
          >
            <Text style={typography.body}>
              {isSubmitting ? t('common.saving') : t('password.change')}
            </Text>
          </Button>

          {email && <ResendCodeButton onSend={() => sendResetCode(email)} />}
        </Column>
      </Host>
    </ScrollView>
  );
}