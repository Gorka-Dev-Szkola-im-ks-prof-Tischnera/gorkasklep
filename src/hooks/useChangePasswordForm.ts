import { useRef, useState } from 'react';
import { useForm, type SubmitHandler } from 'react-hook-form';
import Toast from 'react-native-toast-message';

import { getAuthStatus } from '@/api/client';
import { changePassword, checkNewPassword, parseChangePasswordError } from '@/api/password';

type FormValues = {
  oldPassword: string;
  newPassword: string;
  /** Sprawdzane tylko w aplikacji, nie jest wysyłane. */
  repeatPassword: string;
};

export const CHANGE_PASSWORD_RULES = {
  oldPassword: { required: 'Podaj obecne hasło' },
  newPassword: {
    required: 'Podaj nowe hasło',
    validate: (value: string, values: FormValues) =>
      checkNewPassword(value) ?? (value !== values.oldPassword || 'Nowe hasło musi być inne niż obecne'),
  },
  repeatPassword: {
    required: 'Powtórz nowe hasło',
    validate: (value: string, values: FormValues) => value === values.newPassword || 'Hasła nie są takie same',
  },
};

/** Zmiana hasła, wspólna dla Androida i iOS. `onChanged` czyści natywne pola po sukcesie. */
export function useChangePasswordForm(onChanged: () => void) {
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
      onChanged();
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

  return { control, errors, isSubmitting, serverError, passwordNotSet, revalidate, submit };
}
