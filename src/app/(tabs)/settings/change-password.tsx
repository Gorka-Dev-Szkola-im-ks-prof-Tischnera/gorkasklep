import { Button, Column, Text, useNativeState } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { useRouter } from 'expo-router';
import { Controller } from 'react-hook-form';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';

import { Host } from '@/components/ComposeHost';
import { PasswordField } from '@/components/PasswordField';
import { changePasswordRules, useChangePasswordForm } from '@/hooks/useChangePasswordForm';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useT } from '@/i18n';
import { layout, spacing, typography, useAppTheme } from '@/theme';

export default function ChangePasswordScreen() {
  const t = useT();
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
                  {t('password.notSet')}
                </Text>
                <Text color={colors.error} style={typography.body}>
                  {t('password.resetWarning')}
                </Text>
                <Button
                  modifiers={[fillMaxWidth()]}
                  onClick={() => router.push({ pathname: '/settings/reset-password', params: { email: email ?? '' } })}
                >
                  <Text>{t('password.goToReset')}</Text>
                </Button>
              </Column>
            ) : (
              <Column verticalArrangement={{ spacedBy: spacing.medium }} modifiers={[fillMaxWidth()]}>
                <Text color={colors.onSurfaceVariant} style={typography.body}>
                  {t('password.othersWillSignOut')}
                </Text>

                <Controller
                  control={control}
                  name="oldPassword"
                  rules={changePasswordRules(t).oldPassword}
                  render={({ field }) => (
                    <PasswordField
                      label={t('password.old')}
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
                  rules={changePasswordRules(t).newPassword}
                  render={({ field }) => (
                    <PasswordField
                      label={t('password.new')}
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
                  rules={changePasswordRules(t).repeatPassword}
                  render={({ field }) => (
                    <PasswordField
                      label={t('password.repeatNew')}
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
                  <Text>{isSubmitting ? t('common.saving') : t('password.change')}</Text>
                </Button>
              </Column>
            )}
          </Host>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
