import {
  Button,
  Column,
  Host,
  OutlinedButton,
  OutlinedTextField,
  Text
} from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Controller, useForm, type SubmitHandler } from 'react-hook-form';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { API_URL, api, EMAIL_PATTERN, getErrorMessage, startSession } from '@/api/client';
import { needsEmailCode, sendRegisterCode } from '@/api/emailCode';
import { deviceInfo } from '@/api/session';
import { layout, spacing, typography, useAppTheme } from '@/theme';



type LoginFormValues = {
  email: string;
  password: string;
};

type FieldName = keyof LoginFormValues;

export default function LoginForm() {
  const router = useRouter();
  const { scheme, colors } = useAppTheme();
  const insets = useSafeAreaInsets();


  const [serverError, setServerError] = useState<string | null>(null);
  // Konto czeka na kod z maila (np. ktoś zamknął aplikację przed jego wpisaniem).
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);
  const [isSendingCode, setIsSendingCode] = useState(false);
  const hadFocus = useRef<Record<FieldName, boolean>>({
    email: false,
    password: false,
  });

  const handleFocus =
    (name: FieldName, field: { onBlur: () => void }) =>
    (focused: boolean): void => {
      if (focused) {
        hadFocus.current[name] = true;
      } else if (hadFocus.current[name]) {
        field.onBlur();
      }
    };

  const {
  control,
  handleSubmit,
  getValues,
  formState: { errors, isSubmitting },
} = useForm<LoginFormValues>({
    defaultValues: { email: '', password: '' },
    mode: 'onTouched',
    
  });

  // Blokada przed podwójnym wysłaniem (tap + „Enter”), które tworzyło dwie sesje naraz.
  const submitLock = useRef(false);

  const onSubmit: SubmitHandler<LoginFormValues> = async (data) => {
    if (submitLock.current) return;
    setServerError(null);
    setUnconfirmedEmail(null);

    if (!API_URL) {
      console.warn('EXPO_PUBLIC_API_URL jest puste - .env nie został wczytany');
      setServerError('Brak adresu API (EXPO_PUBLIC_API_URL). Zgłoś błąd do twórcy aplikacji.');
      return;
    }

    submitLock.current = true;
    try {
      // Stack.Protected w _layout.tsx sam zdejmie ekrany logowania i pokaże ekran główny.
      await startSession(async () => {
        const response = await api.post('/api/auth/login', {
          email: data.email.trim(),
          password: data.password,
          ...deviceInfo(),
        });
        return response.data;
      });
    } catch (err) {
      setServerError(getErrorMessage(err, 'Nie udało się zalogować'));
      if (needsEmailCode(err)) setUnconfirmedEmail(data.email.trim());
    } finally {
      submitLock.current = false;
    }
  };

  const sendCode = async (email: string) => {
    if (submitLock.current) return;
    submitLock.current = true;
    setIsSendingCode(true);
    try {
      await sendRegisterCode(email);
      router.push({ pathname: '/register/otp', params: { email } });
    } catch (err) {
      setServerError(getErrorMessage(err, 'Nie udało się wysłać kodu'));
    } finally {
      submitLock.current = false;
      setIsSendingCode(false);
    }
  };

  return (
    <View style={[layout.screen, { backgroundColor: colors.background, paddingBottom: insets.bottom }]}>
      <KeyboardAvoidingView style={layout.screen} behavior="height">
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[layout.screenContent, { paddingTop: spacing.large }]}>
          <Host colorScheme={scheme} matchContents={{ vertical: true }}>
            <Column verticalArrangement={{ spacedBy: spacing.medium }} modifiers={[fillMaxWidth()]}>
              <Text color={colors.onSurfaceVariant} style={typography.body}>Wpisz dane swojego konta.</Text>
            </Column>
          </Host>
          <View style={layout.sectionSpacer} />
    <Host
      colorScheme={scheme}
      matchContents={{ vertical: true }}
      style={layout.fullWidth}
    >
      <Column verticalArrangement={{ spacedBy: spacing.medium }} modifiers={[fillMaxWidth()]}>
        <Controller
          control={control}
          name="email"
          rules={{
            required: 'Podaj email',
            // Klawiatura potrafi dodać spację na końcu; wysyłamy adres już bez niej.
            validate: (value) => EMAIL_PATTERN.test(value.trim()) || 'Podaj poprawny adres email',
          }}
          render={({ field }) => (
            <OutlinedTextField
              singleLine
              isError={!!errors.email}
              modifiers={[fillMaxWidth()]}
              keyboardOptions={{
                keyboardType: 'email',
                capitalization: 'none',
                autoCorrectEnabled: false,
                imeAction: 'next',
              }}
              onValueChange={field.onChange}
              onFocusChanged={handleFocus('email', field)}
            >
              <OutlinedTextField.Label>
                <Text>Email</Text>
              </OutlinedTextField.Label>
              {errors.email && (
                <OutlinedTextField.SupportingText>
                  <Text color={colors.error}>{errors.email.message}</Text>
                </OutlinedTextField.SupportingText>
              )}
            </OutlinedTextField>
          )}
        />

        <Controller
          control={control}
          name="password"
          rules={{
            required: 'Podaj hasło',
            minLength: { value: 8, message: 'Minimum 8 znaków' },
          }}
          render={({ field }) => (
            <OutlinedTextField
              singleLine
              isError={!!errors.password}
              modifiers={[fillMaxWidth()]}
              visualTransformation="password"
              keyboardOptions={{
                keyboardType: 'password',
                capitalization: 'none',
                autoCorrectEnabled: false,
                imeAction: 'done',
              }}
              keyboardActions={{ onDone: () => handleSubmit(onSubmit)() }}
              onValueChange={field.onChange}
              onFocusChanged={handleFocus('password', field)}
            >
              <OutlinedTextField.Label>
                <Text>Hasło</Text>
              </OutlinedTextField.Label>
              {errors.password && (
                <OutlinedTextField.SupportingText>
                  <Text color={colors.error}>{errors.password.message}</Text>
                </OutlinedTextField.SupportingText>
              )}
            </OutlinedTextField>
          )}
        />

        {serverError && <Text color={colors.error}>{serverError}</Text>}
        {unconfirmedEmail && (
          <OutlinedButton
            enabled={!isSendingCode}
            modifiers={[fillMaxWidth()]}
            onClick={() => void sendCode(unconfirmedEmail)}
          >
            <Text>{isSendingCode ? 'Wysyłanie…' : 'Wyślij nowy kod'}</Text>
          </OutlinedButton>
        )}

        <Button
          enabled={!isSubmitting && !isSendingCode}
          modifiers={[fillMaxWidth()]}
          onClick={() => void handleSubmit(onSubmit)()}
        >
          
          <Text>{isSubmitting ? 'Logowanie…' : 'Zaloguj się'}</Text>
        </Button>
        <OutlinedButton
  onClick={() =>
    router.push({
      pathname: '/login/send-otp',
      params: {
        email: getValues('email').trim(),
      },
    })
  }
  modifiers={[fillMaxWidth()]}
>
  <Text>Nie pamiętasz hasła?</Text>
</OutlinedButton>
      </Column>
    </Host>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}