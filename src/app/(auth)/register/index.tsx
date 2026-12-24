import { Button, Column, Host, OutlinedButton, OutlinedTextField, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { isAxiosError } from 'axios';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Controller, useForm, type SubmitHandler } from 'react-hook-form';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { API_URL, api, EMAIL_PATTERN, getErrorMessage } from '@/api/client';
import { sendRegisterCode } from '@/api/emailCode';
import { checkNewPassword } from '@/api/password';
import { layout, spacing, typography, useAppTheme } from '@/theme';



type RegisterValues = {
  email: string;
  password: string;
  confirmPassword: string;
};

export default function RegisterScreen() {
  const { scheme, colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [serverError, setServerError] = useState<string | null>(null);
  // Adres, na który poszedł kod: tyle widać po cofnięciu się z ekranu kodu.
  const [submittedEmail, setSubmittedEmail] = useState<string | null>(null);
  const router = useRouter();
  const hadFocus = useRef<Record<keyof RegisterValues, boolean>>({
    email: false,
    password: false,
    confirmPassword: false,
  });
  const { control, handleSubmit, getValues, reset, formState: { errors, isSubmitting } } = useForm<RegisterValues>({
    defaultValues: { email: '', password: '', confirmPassword: '' },
    mode: 'onTouched',
  });

  const handleFocus = (name: keyof RegisterValues, onBlur: () => void) => (focused: boolean) => {
    if (focused) hadFocus.current[name] = true;
    else if (hadFocus.current[name]) onBlur();
  };

  // Blokada synchroniczna: drugie szybkie tapnięcie przychodzi, zanim przycisk się wyłączy.
  const submitLock = useRef(false);

  const goToOtp = (email: string) => router.push({ pathname: '/register/otp', params: { email } });

  const onSubmit: SubmitHandler<RegisterValues> = async ({ email, password }) => {
    if (submitLock.current) return;
    setServerError(null);
    if (!API_URL) {
      setServerError('Brak adresu API (EXPO_PUBLIC_API_URL).');
      return;
    }

    const trimmedEmail = email.trim();

    submitLock.current = true;
    try {
      await api.post('/api/auth/register', { email: trimmedEmail, password });
      setSubmittedEmail(trimmedEmail);
      goToOtp(trimmedEmail);
    } catch (error) {
      const detail = isAxiosError<{ detail?: unknown }>(error) ? error.response?.data?.detail : undefined;
      // 409 + „nie przeszło weryfikacji”: konto istnieje, ale e-mail nie jest potwierdzony → wyślij nowy kod.
      if (isAxiosError(error) && error.response?.status === 409 &&
          typeof detail === 'string' && detail.includes('weryfikacji')) {
        try {
          await sendRegisterCode(trimmedEmail);
          goToOtp(trimmedEmail);
        } catch (codeError) {
          setServerError(getErrorMessage(codeError, 'Nie udało się wysłać kodu'));
        }
        return;
      }
      setServerError(getErrorMessage(error, 'Błąd rejestracji'));
    } finally {
      submitLock.current = false;
    }
  };

  // Pola formularza powstaną od nowa i będą puste, więc wszystko, co o nich pamiętamy, też czyścimy.
  const startOver = () => {
    reset();
    hadFocus.current = { email: false, password: false, confirmPassword: false };
    setSubmittedEmail(null);
  };

  return (
    <View style={[layout.screen, { backgroundColor: colors.background, paddingBottom: insets.bottom }]}>
      <KeyboardAvoidingView style={layout.screen} behavior="height">
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[layout.screenContent, { paddingTop: spacing.large }]}>
          <Host colorScheme={scheme} matchContents={{ vertical: true }} style={layout.fullWidth}>
            <Column verticalArrangement={{ spacedBy: spacing.medium }} modifiers={[fillMaxWidth()]}>
              {submittedEmail ? (
                <>
                  <Text color={colors.onBackground} style={typography.body}>
                    {`Wysłaliśmy kod na adres ${submittedEmail}. Wpisz go, żeby dokończyć rejestrację.`}
                  </Text>
                  <Button modifiers={[fillMaxWidth()]} onClick={() => goToOtp(submittedEmail)}>
                    <Text>Wpisz kod</Text>
                  </Button>
                  <OutlinedButton modifiers={[fillMaxWidth()]} onClick={startOver}>
                    <Text>Użyj innego adresu</Text>
                  </OutlinedButton>
                </>
              ) : (
                <>
                  <Text color={colors.onSurfaceVariant} style={typography.body}>Wpisz dane nowego konta.</Text>
                  <Controller control={control} name="email"
                  rules={{
                    required: 'Podaj email',
                    // Klawiatura potrafi dodać spację na końcu; wysyłamy adres już bez niej.
                    validate: (value) => EMAIL_PATTERN.test(value.trim()) || 'Podaj poprawny adres email',
                    }}
                    render={({ field }) => (
                      <OutlinedTextField singleLine isError={!!errors.email} modifiers={[fillMaxWidth()]}
                        keyboardOptions={{ keyboardType: 'email', capitalization: 'none', autoCorrectEnabled: false, imeAction: 'next' }}
                        onValueChange={field.onChange} onFocusChanged={handleFocus('email', field.onBlur)}>
                        <OutlinedTextField.Label><Text>Email</Text></OutlinedTextField.Label>
                        {errors.email && <OutlinedTextField.SupportingText><Text color={colors.error}>{errors.email.message}</Text></OutlinedTextField.SupportingText>}
                      </OutlinedTextField>
                    )} />
                  <Controller control={control} name="password"
                    rules={{ required: 'Podaj hasło', validate: (value) => checkNewPassword(value) ?? true }}
                    render={({ field }) => (
                      <OutlinedTextField singleLine isError={!!errors.password} modifiers={[fillMaxWidth()]} visualTransformation="password"
                        keyboardOptions={{ keyboardType: 'password', capitalization: 'none', autoCorrectEnabled: false, imeAction: 'next' }}
                        onValueChange={field.onChange} onFocusChanged={handleFocus('password', field.onBlur)}>
                        <OutlinedTextField.Label><Text>Hasło</Text></OutlinedTextField.Label>
                        {errors.password && <OutlinedTextField.SupportingText><Text color={colors.error}>{errors.password.message}</Text></OutlinedTextField.SupportingText>}
                      </OutlinedTextField>
                    )} />
                  <Controller control={control} name="confirmPassword"
                    rules={{ required: 'Potwierdź hasło', validate: value => value === getValues('password') || 'Hasła nie są takie same' }}
                    render={({ field }) => (
                      <OutlinedTextField singleLine isError={!!errors.confirmPassword} modifiers={[fillMaxWidth()]} visualTransformation="password"
                        keyboardOptions={{ keyboardType: 'password', capitalization: 'none', autoCorrectEnabled: false, imeAction: 'done' }}
                        keyboardActions={{ onDone: () => handleSubmit(onSubmit)() }}
                        onValueChange={field.onChange} onFocusChanged={handleFocus('confirmPassword', field.onBlur)}>
                        <OutlinedTextField.Label><Text>Powtórz hasło</Text></OutlinedTextField.Label>
                        {errors.confirmPassword && <OutlinedTextField.SupportingText><Text color={colors.error}>{errors.confirmPassword.message}</Text></OutlinedTextField.SupportingText>}
                      </OutlinedTextField>
                    )} />
                  {serverError && <Text color={colors.error}>{serverError}</Text>}
                  <Button enabled={!isSubmitting} modifiers={[fillMaxWidth()]} onClick={() => void handleSubmit(onSubmit)()}>
                    <Text>{isSubmitting ? 'Wysyłanie…' : 'Zarejestruj się'}</Text>
                  </Button>
                </>
              )}
            </Column>
          </Host>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
