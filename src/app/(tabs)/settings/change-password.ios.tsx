import { Section, useNativeState } from '@expo/ui/swift-ui';
import { useRouter } from 'expo-router';
import { Controller } from 'react-hook-form';

import { PasswordField } from '@/components/PasswordField';
import { FormActions, FormButton, FormScreen, Note } from '@/components/swiftui';
import { changePasswordRules, useChangePasswordForm } from '@/hooks/useChangePasswordForm';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useT } from '@/i18n';

export default function ChangePasswordScreen() {
  const t = useT();
  const router = useRouter();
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

  if (passwordNotSet) {
    return (
      <FormScreen>
        <Section>
          <Note tone="normal">
            {t('password.notSet')}
          </Note>
          <Note tone="error">{t('password.resetWarning')}</Note>
        </Section>
        <FormActions>
          <FormButton
            label={t('password.goToReset')}
            onPress={() => router.push({ pathname: '/settings/reset-password', params: { email: email ?? '' } })}
          />
        </FormActions>
      </FormScreen>
    );
  }

  return (
    <FormScreen>
      <Section>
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
      </Section>
      <Section footer={<Note>{t('password.othersWillSignOut')}</Note>}>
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
      </Section>
      <FormActions error={serverError}>
        <FormButton
          label={isSubmitting ? t('common.saving') : t('password.change')}
          busy={isSubmitting}
          enabled={!isSubmitting}
          onPress={submit}
        />
      </FormActions>
    </FormScreen>
  );
}
