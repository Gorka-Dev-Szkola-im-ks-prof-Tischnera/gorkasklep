
import {
  Button,
  Column,
  Host,
  OutlinedTextField,
  Text,
  useNativeState,
} from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { API_URL, EMAIL_PATTERN, getAuthStatus, getErrorMessage } from '@/api/client';
import { sendResetCode } from '@/api/emailCode';
import { useT } from '@/i18n';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, ScrollView, View } from 'react-native';
import {
  layout,
  spacing,
  typography,
  useAppTheme,
} from '@/theme';

export default function ForgotPassword() {
  const t = useT();
  const router = useRouter();
  const { scheme, colors } = useAppTheme();

  // Pobranie emaila przekazanego z ekranu logowania
  const params = useLocalSearchParams<{
    email?: string | string[];
  }>();

  const initialEmail = Array.isArray(params.email)
    ? params.email[0] ?? ''
    : params.email ?? '';

  // Natywny stan pola Jetpack Compose
  const email = useNativeState(initialEmail);

  // Zwykły stan Reacta
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Blokada synchroniczna: drugie szybkie tapnięcie przychodzi, zanim przycisk się wyłączy.
  const submitLock = useRef(false);

  const submit = async () => {
    if (submitLock.current) return;

    const emailValue = email.get().trim();

    if (!emailValue) {
      Alert.alert(t('auth.emailMissing'), t('auth.enterEmail'));
      return;
    }

    if (!EMAIL_PATTERN.test(emailValue)) {
      Alert.alert(t('auth.emailInvalidTitle'), t('auth.emailInvalid'));
      return;
    }

    if (!API_URL) {
      Alert.alert(
        t('errors.config'),
        t('errors.noApiUrl'),
      );
      return;
    }

    submitLock.current = true;
    setIsSubmitting(true);

    try {
      await sendResetCode(emailValue);

      router.push({
        // Zalogowany (konto bez hasła) otwiera ten ekran z ustawień; grupa (auth) jest dla niego niedostępna.
        pathname: getAuthStatus() === 'signedIn' ? '/settings/reset-password/verify' : '/login/verify-otp',
        params: {
          email: emailValue,
        },
      });
    } catch (error) {
      Alert.alert(t('auth.sendCodeFailed'), getErrorMessage(error, t('common.retry')));
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Stack.Screen options={{ title: t('password.reset') }} />

      <ScrollView
        style={[
          layout.screen,
          { backgroundColor: colors.background },
        ]}
        contentContainerStyle={layout.screenContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={layout.sectionSpacer} />

        <Host
          colorScheme={scheme}
          style={layout.fullWidth}
          matchContents={{
            horizontal: false,
            vertical: true,
          }}
        >
          <Column
            modifiers={[fillMaxWidth()]}
            verticalArrangement={{
              spacedBy: spacing.large,
            }}
          >
            <Column
              modifiers={[fillMaxWidth()]}
              verticalArrangement={{
                spacedBy: spacing.small,
              }}
            >
              <Text
                style={typography.screenTitle}
                color={colors.onBackground}
              >
                {t('password.reset')}
              </Text>

              <Text
                style={typography.body}
                color={colors.onSurfaceVariant}
              >
                {t('auth.resetIntro')}
              </Text>
            </Column>

            <OutlinedTextField
              value={email}
              onValueChange={(value) => email.set(value)}
              enabled={!isSubmitting}
              singleLine
              keyboardOptions={{
                keyboardType: 'email',
                capitalization: 'none',
                autoCorrectEnabled: false,
                imeAction: 'done',
              }}
              modifiers={[fillMaxWidth()]}
            >
              <OutlinedTextField.Label>
                <Text>{t('auth.emailAddress')}</Text>
              </OutlinedTextField.Label>
            </OutlinedTextField>

            <Button
              enabled={!isSubmitting}
              onClick={() => void submit()}
              modifiers={[fillMaxWidth()]}
            >
              <Text style={typography.body}>
                {isSubmitting ? t('common.sending') : t('auth.sendCode')}
              </Text>
            </Button>
          </Column>
        </Host>
      </ScrollView>
    </>
  );
}
