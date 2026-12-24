import { act, fireEvent, screen } from '@testing-library/react-native';
import { Stack } from 'expo-router';
import { renderRouter } from 'expo-router/testing-library';

import Welcome from '@/app/(auth)/index';
import Login from '@/app/(auth)/login/index';
import SendResetCode from '@/app/(auth)/login/send-otp';
import ResetPassword from '@/app/(auth)/login/verify-otp';
import Register from '@/app/(auth)/register/index';
import RegisterCode from '@/app/(auth)/register/otp';

/** Prawdziwe ekrany z grupy (auth) i prawdziwy router, od podanego adresu. */
export async function openApp(initialUrl = '/') {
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
    { initialUrl },
  );
}

/** Stack zostawia ekrany pod spodem, więc ten sam napis może być na kilku: liczy się ten na wierzchu. */
const onTop = <T,>(found: T[]): T => {
  const last = found.at(-1);
  if (!last) throw new Error('Nie ma takiego elementu na ekranie');
  return last;
};

export const button = (name: string) => onTop(screen.getAllByRole('button', { name }));
export const hasButton = (name: string) => screen.queryAllByRole('button', { name }).length > 0;
export const shows = (text: string | RegExp) => screen.queryAllByText(text).length > 0;

/** `times` > 1: kolejne tapnięcia, zanim React zdąży narysować zablokowany przycisk. */
export async function tap(name: string, times = 1) {
  const target = button(name);
  await act(async () => {
    for (let i = 0; i < times; i += 1) void fireEvent.press(target);
  });
}

export async function type(label: string, value: string) {
  await fireEvent.changeText(onTop(screen.getAllByLabelText(label)), value);
}
