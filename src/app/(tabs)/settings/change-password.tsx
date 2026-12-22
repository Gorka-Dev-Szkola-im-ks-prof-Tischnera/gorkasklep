import { Button, Column, Host, Text, useNativeState } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Controller, useForm, type SubmitHandler } from 'react-hook-form';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import Toast from 'react-native-toast-message';

import { getAuthStatus } from '@/api/client';
import { changePassword, checkNewPassword, parseChangePasswordError } from '@/api/password';
import { PasswordField } from '@/components/PasswordField';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { layout, spacing, typography, useAppTheme } from '@/theme';

type FormValues = {
  oldPassword: string;
  newPassword: string;
  /** Sprawdzane tylko w aplikacji, nie jest wysyłane. */
  repeatPassword: string;
};

export default function ChangePasswordScreen() {
  const router = useRouter();
  const { scheme, colors } = useAppTheme();
  const { email } = useCurrentUser();

  // Tekst pól trzyma natywny stan, żeby dało się je wyczyścić po sukcesie.
  const oldText = useNativeState('');
  const newText = useNativeState('');
  const repeatText = useNativeState('');

  const [serverError, setServerError] = useState<string | null>(null);
  const [passwordNotSet, setPasswordNotSet] = useState(false);
  // Blokada przed podwójnym wysłaniem (tap + „Gotowe” na klawiaturze).
  const submitLock = useRef(false);

  const { control, handleSubmit, getValues, trigger, reset, setError, formState: { errors, isSubmitting } } =
    useForm<FormValues>({
      defaultValues: { oldPassword: '', newPassword: '', repeatPassword: '' },
      mode: 'onTouched',
    });

  // Reguły pól zależą od siebie, więc zmiana jednego odświeża błąd drugiego (jeśli jest już wypełnione).
  const revalidate = (name: 'newPassword' | 'repeatPassword') => {
    if (getValues(name)) void trigger(name);
  };

  const onSubmit: SubmitHandler<FormValues> = async ({ oldPassword, newPassword }) => {
    if (submitLock.current) return;
    submitLock.current = true;
    setServerError(null);
    try {
      await changePassword(oldPassword, newPassword);
      reset();
      oldText.set('');
      newText.set('');
      repeatText.set('');
      Toast.show({ type: 'success', text1: 'Hasło zmienione', text2: 'Pozostałe urządzenia zostały wylogowane.' });
    } catch (error) {
      // Błędu nie logujemy: AxiosError zawiera treść zapytania, czyli hasła.
      // Sesja wygasła: interceptor już wylogował i pokazał komunikat.
      if (getAuthStatus() !== 'signedIn') return;
      const parsed = parseChangePasswordError(error);
      if (parsed.oldPassword) setError('oldPassword', { message: parsed.oldPassword }, { shouldFocus: false });
      if (parsed.newPassword) setError('newPassword', { message: parsed.newPassword }, { shouldFocus: false });
      if (parsed.general) setServerError(parsed.general);
      if (parsed.passwordNotSet) setPasswordNotSet(true);
    } finally {
      submitLock.current = false;
    }
  };

  const submit = () => void handleSubmit(onSubmit)();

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
                  rules={{ required: 'Podaj obecne hasło' }}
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
                  rules={{
                    required: 'Podaj nowe hasło',
                    validate: (value, values) =>
                      checkNewPassword(value) ??
                      (value !== values.oldPassword || 'Nowe hasło musi być inne niż obecne'),
                  }}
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
                  rules={{
                    required: 'Powtórz nowe hasło',
                    validate: (value, values) => value === values.newPassword || 'Hasła nie są takie same',
                  }}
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
