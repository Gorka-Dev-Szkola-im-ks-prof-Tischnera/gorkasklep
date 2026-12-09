import { Button, Column, Host, OutlinedTextField, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import axios, { isAxiosError } from 'axios';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Controller, useForm, type SubmitHandler } from 'react-hook-form';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { layout, spacing, typography, useAppTheme } from '../../theme';


const API_URL = process.env.EXPO_PUBLIC_API_URL;

type RegisterValues = {
  email: string;
  password: string;
  confirmPassword: string;
};

export default function RegisterScreen() {
  const { scheme, colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const router = useRouter();
  const hadFocus = useRef<Record<keyof RegisterValues, boolean>>({
    email: false,
    password: false,
    confirmPassword: false,
  });
  const { control, handleSubmit, getValues, formState: { errors, isSubmitting } } = useForm<RegisterValues>({
    defaultValues: { email: '', password: '', confirmPassword: '' },
    mode: 'onTouched',
  });

  const handleFocus = (name: keyof RegisterValues, onBlur: () => void) => (focused: boolean) => {
    if (focused) hadFocus.current[name] = true;
    else if (hadFocus.current[name]) onBlur();
  };

  const onSubmit: SubmitHandler<RegisterValues> = async ({ email, password }) => {
    setServerError(null);
    if (!API_URL) {
      setServerError('Brak adresu API (EXPO_PUBLIC_API_URL).');
      return;
    }

    try {
      await axios.post(`${API_URL}/api/auth/register`, { email: email.trim(), password });
      setSubmitted(true);
      router.push({ pathname: '/register/otp', params: { email: email.trim() } });
    } catch (error) {
      if (isAxiosError<{ message?: string; detail?: string }>(error)) {
        if (!error.response) {
          setServerError('Brak połączenia z serwerem. Spróbuj ponownie.');
          return;
        }
        if(error.response.status === 401) {
          await axios.get(`${API_URL}/api/auth/register/new-otp?email=${email.trim()}`,).catch(() => {
          });
          router.push({ pathname: '/register/otp', params: { email: email.trim() } });

        }
        const detail = error.response.data?.detail;
        setServerError(error.response.data?.message ?? (typeof detail === 'string' ? detail : `Błąd rejestracji (HTTP ${error.response.status}).`));
        return;
      }
      setServerError('Nieoczekiwany błąd. Spróbuj ponownie.');
    }
  };

  return (
    <View style={[layout.screen, { backgroundColor: colors.background, paddingBottom: insets.bottom }]}>
      <KeyboardAvoidingView style={layout.screen} behavior="height">
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[layout.screenContent, { paddingTop: spacing.large }]}>
          <Host colorScheme={scheme} matchContents={{ vertical: true }} style={layout.fullWidth}>
            <Column verticalArrangement={{ spacedBy: spacing.medium }} modifiers={[fillMaxWidth()]}>
              {submitted ? (
                <Text color={colors.onBackground} style={typography.body}>Dane rejestracji zostały wysłane.</Text>
              ) : (
                <>
                  <Text color={colors.onSurfaceVariant} style={typography.body}>Wpisz dane nowego konta.</Text>
                  <Controller control={control} name="email"
                  rules={{
                    required: 'Podaj email',
                    validate: (value) => value.trim().length >= 3 || 'Minimum 3 znaki',
                    pattern: {
                      value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
                      message: 'Podaj poprawny adres email',
                      },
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
                    rules={{ required: 'Podaj hasło', minLength: { value: 8, message: 'Minimum 8 znaków' } }}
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
                  <Button enabled={!isSubmitting} modifiers={[fillMaxWidth()]} onClick={handleSubmit(onSubmit)}>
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
