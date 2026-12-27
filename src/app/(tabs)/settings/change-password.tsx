import { Button, Column, Host, Text, useNativeState } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { useRouter } from 'expo-router';
import { Controller } from 'react-hook-form';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';

import { PasswordField } from '@/components/PasswordField';
import { CHANGE_PASSWORD_RULES, useChangePasswordForm } from '@/hooks/useChangePasswordForm';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { layout, spacing, typography, useAppTheme } from '@/theme';

export default function ChangePasswordScreen() {
  const router = useRouter();
  const { scheme, colors } = useAppTheme();
  const { email } = useCurrentUser();

  // Tekst pól trzyma natywny stan, żeby dało się je wyczyścić po sukcesie.
  const oldText = useNativeState('');
  const newText = useNativeState('');
  const repeatText = useNativeState('');

  const { control, errors, isSubmitting, serverError, passwordNotSet, revalidate, submit } = useChangePasswordForm(() => {
    oldText.set('');
    newText.set('');
    repeatText.set('');
  });

  return (
    <View style={[layout.screen, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView style={layout.screen} behavior="height">
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[layout.screenContent, { paddingTop: spacing.large }]}
        >
          <Host colorScheme={scheme} matchContents={{ vertical: true }} style={layout.fullWidth}>
            {passwordNotSet ? (
              <Column verticalArrangement={{ spacedBy: spacing.medium }} modifiers={[fillMaxWidth()]}>
                <Text color={colors.onBackground} style={typography.body}>
                  To konto nie ma jeszcze hasła, bo zostało założone przez Google lub GorkaAPI. Możesz je ustawić
                  przez reset hasła: wyślemy kod na Twój adres e-mail.
                </Text>
                <Text color={colors.error} style={typography.body}>
                  Uwaga: reset hasła wylogowuje ze wszystkich urządzeń, także z tego.
                </Text>
                <Button
                  modifiers={[fillMaxWidth()]}
                  onClick={() => router.push({ pathname: '/settings/reset-password', params: { email: email ?? '' } })}
                >
                  <Text>Przejdź do resetu hasła</Text>
                </Button>
              </Column>
            ) : (
              <Column verticalArrangement={{ spacedBy: spacing.medium }} modifiers={[fillMaxWidth()]}>
                <Text color={colors.onSurfaceVariant} style={typography.body}>
                  Po zmianie hasła pozostałe urządzenia zostaną wylogowane.
                </Text>

                <Controller
                  control={control}
                  name="oldPassword"
                  rules={CHANGE_PASSWORD_RULES.oldPassword}
                  render={({ field }) => (
                    <PasswordField
                      label="Obecne hasło"
                      value={oldText}
                      autofill="current-password"
                      enabled={!isSubmitting}
                      error={errors.oldPassword?.message}
                      onChange={(value) => {
                        field.onChange(value);
                        revalidate('newPassword');
                      }}
                      onBlur={field.onBlur}
                    />
                  )}
                />
                <Controller
                  control={control}
                  name="newPassword"
                  rules={CHANGE_PASSWORD_RULES.newPassword}
                  render={({ field }) => (
                    <PasswordField
                      label="Nowe hasło"
                      value={newText}
                      autofill="new-password"
                      enabled={!isSubmitting}
                      error={errors.newPassword?.message}
                      onChange={(value) => {
                        field.onChange(value);
                        revalidate('repeatPassword');
                      }}
                      onBlur={field.onBlur}
                    />
                  )}
                />
                <Controller
                  control={control}
                  name="repeatPassword"
                  rules={CHANGE_PASSWORD_RULES.repeatPassword}
                  render={({ field }) => (
                    <PasswordField
                      label="Powtórz nowe hasło"
                      value={repeatText}
                      autofill="new-password"
                      enabled={!isSubmitting}
                      error={errors.repeatPassword?.message}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      onDone={submit}
                    />
                  )}
                />

                {serverError && <Text color={colors.error}>{serverError}</Text>}

                <Button enabled={!isSubmitting} modifiers={[fillMaxWidth()]} onClick={submit}>
                  <Text>{isSubmitting ? 'Zapisywanie…' : 'Zmień hasło'}</Text>
                </Button>
              </Column>
            )}
          </Host>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
