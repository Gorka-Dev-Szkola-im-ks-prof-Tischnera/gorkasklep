import {
  Button,
  Column,
  Host,
  OutlinedButton,
  OutlinedTextField,
  Text
} from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { isAxiosError, type AxiosError } from 'axios';
import * as Device from 'expo-device';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm, type SubmitHandler } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, setAccessToken } from '../../api/client';
import { saveRefreshToken } from '../../api/refreshToken';
import { layout, spacing, typography, useAppTheme } from '../../theme';
import {getAccessToken} from "../../api/client";
import {readRefreshToken} from "../../api/refreshToken";


const API_URL = process.env.EXPO_PUBLIC_API_URL;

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
  const [accountEmail, setAccountEmail] = useState<string | null>(null);
  const hadFocus = useRef<Record<FieldName, boolean>>({
    email: false,
    password: false,
  });
  useEffect(() => {
    const checkAuthentication = async () => {
      if (getAccessToken() || await readRefreshToken()) {
        router.replace('/');
      }
    };

    void checkAuthentication();
  }, [router]);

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

  const onSubmit: SubmitHandler<LoginFormValues> = async (data) => {
    setServerError(null);
    setAccountEmail(null);
    setAccessToken(null);

    if (!API_URL) {
      console.warn('EXPO_PUBLIC_API_URL jest puste - .env nie został wczytany');
      setServerError('Brak adresu API (EXPO_PUBLIC_API_URL). Zgłoś błąd do twórcy aplikacji.');
      return;
    }

    try {
      const response = await api.post('/api/auth/login', {
        email: data.email.trim(),
        password: data.password,
        device_name: Device.deviceName || Device.modelName || 'Nieznane urządzenie',
        device_type: Platform.OS,
      });
      const { access_token, refresh_token } = response.data;
      if (typeof access_token !== 'string' || !access_token.trim() ||
          typeof refresh_token !== 'string' || !refresh_token.trim()) {
        throw new Error('Serwer nie zwrócił poprawnych tokenów.');
      }
      await saveRefreshToken(refresh_token);
      setAccessToken(access_token);
      router.push('/');
    } catch (err) {
      if (isAxiosError(err)) {

        if (!err.response) {
          setServerError(`Brak połączenia z serwerem (${err.code ?? err.message}).`);
          return;
        }

        const errorData = (err as AxiosError<{ message?: string; detail?: string }>).response?.data;
        const message = errorData?.detail ?? errorData?.message;
        setServerError(message ?? `Błąd zapytania (HTTP ${err.response?.status}).`);
        return;
      }

      setServerError(err instanceof Error ? err.message : 'Nieoczekiwany błąd.');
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
            pattern: {
      value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
      message: 'Podaj poprawny adres email',
    },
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
        {accountEmail && <Text color={colors.onBackground}>Zalogowano jako {accountEmail}</Text>}

        <Button
          enabled={!isSubmitting}
          modifiers={[fillMaxWidth()]}
          onClick={handleSubmit(onSubmit)}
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