import { Section, useNativeState } from '@expo/ui/swift-ui';
import { useRouter } from 'expo-router';
import { Controller } from 'react-hook-form';

import { PasswordField } from '@/components/PasswordField';
import { FormActions, FormButton, FormScreen, Note } from '@/components/swiftui';
import { CHANGE_PASSWORD_RULES, useChangePasswordForm } from '@/hooks/useChangePasswordForm';
import { useCurrentUser } from '@/hooks/useCurrentUser';

export default function ChangePasswordScreen() {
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
            To konto nie ma jeszcze hasła, bo zostało założone przez Google lub GorkaAPI. Możesz je ustawić przez reset hasła: wyślemy kod na Twój adres e-mail.
          </Note>
          <Note tone="error">Uwaga: reset hasła wylogowuje ze wszystkich urządzeń, także z tego.</Note>
        </Section>
        <FormActions>
          <FormButton
            label="Przejdź do resetu hasła"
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
      </Section>
      <Section footer={<Note>Po zmianie hasła pozostałe urządzenia zostaną wylogowane.</Note>}>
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
      </Section>
      <FormActions error={serverError}>
        <FormButton
          label={isSubmitting ? 'Zapisywanie…' : 'Zmień hasło'}
          busy={isSubmitting}
          enabled={!isSubmitting}
          onPress={submit}
        />
      </FormActions>
    </FormScreen>
  );
}
