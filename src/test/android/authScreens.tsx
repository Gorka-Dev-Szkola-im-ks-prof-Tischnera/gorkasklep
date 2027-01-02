import { act, fireEvent, screen } from '@testing-library/react-native';
import { type Href, router, Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';

import Welcome from '@/app/(auth)/index';
import Login from '@/app/(auth)/login/index';
import SendResetCode from '@/app/(auth)/login/send-otp';
import ResetPassword from '@/app/(auth)/login/verify-otp';
import Register from '@/app/(auth)/register/index';
import RegisterCode from '@/app/(auth)/register/otp';

/** Prawdziwe ekrany z grupy (auth) i prawdziwy router: ekran powitalny, a na nim ten spod `url`. */
export async function openApp(url?: Href) {
  await renderRouter(
    {
      _layout: () => <Stack />,
      '(auth)/index': Welcome,
      '(auth)/login/index': Login,
      '(auth)/login/send-otp': SendResetCode,
      '(auth)/login/verify-otp': ResetPassword,
      '(auth)/register/index': Register,
      '(auth)/register/otp': RegisterCode,
    },
    { initialUrl: '/' },
  );
  if (url) await act(async () => router.push(url));
}

/** Stack zostawia ekrany pod spodem, więc ten sam napis może być na kilku: liczy się ten na wierzchu. */
const onTop = <T,>(found: T[]): T => {
  const last = found.at(-1);
  if (!last) throw new Error('Nie ma takiego elementu na ekranie');
  return last;
};

export const shows = (text: string | RegExp) => screen.queryAllByText(text).length > 0;

export async function tap(name: string) {
  await fireEvent.press(onTop(screen.getAllByText(name)));
}

/** Dwa tapnięcia, zanim React zdąży narysować wyłączony przycisk. */
export async function doubleTap(name: string) {
  let target: ReturnType<typeof screen.getByText> | null = onTop(screen.getAllByText(name));
  while (target && !target.props.onClick) target = target.parent;
  await act(async () => {
    target?.props.onClick();
    target?.props.onClick();
  });
}

/** Zaznacza zgodę na regulamin w rejestracji. */
export const acceptTerms = () => tap('Akceptuję regulamin i znam politykę prywatności.');

export async function type(label: string, value: string) {
  await fireEvent.changeText(onTop(screen.getAllByLabelText(label)), value);
}
