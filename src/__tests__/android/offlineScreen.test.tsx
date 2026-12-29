import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { clearSession, getAuthStatus, type OfflineReason, setAuthStatus, setOffline } from '@/api/client';
import { saveRefreshToken } from '@/api/refreshToken';
import { OfflineScreen } from '@/components/OfflineScreen';

import { type Reply, startFakeServer } from '@/test/android/fakeServer';

type MockAction = { label: string; onPress: () => void };
type MockMessageProps = { message: string; action: MockAction; secondaryAction: MockAction };

// Prawdziwy rysuje przyciski w Compose, którego w testach nie ma. Tu liczą się tylko teksty.
jest.mock('@/components/CenteredMessage', () => {
  const { Text } = jest.requireActual('react-native');
  return {
    CenteredMessage: ({ message, action, secondaryAction }: MockMessageProps) => (
      <>
        <Text>{message}</Text>
        <Text onPress={action.onPress}>{action.label}</Text>
        <Text onPress={secondaryAction.onPress}>{secondaryAction.label}</Text>
      </>
    ),
  };
});
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: { signOut: jest.fn(async () => null) },
}));

const shows = (text: RegExp) => screen.queryAllByText(text).length > 0;

async function open(reason: OfflineReason) {
  await clearSession();
  await saveRefreshToken('refresh-1');
  setAuthStatus('unknown');
  setOffline(reason);
  await render(<OfflineScreen />);
}

beforeEach(() => {
  jest.useFakeTimers();
  startFakeServer(() => new Promise<Reply>(() => undefined));
});
afterEach(async () => {
  // Próba z jednego testu nie może trwać w następnym.
  await act(() => jest.advanceTimersByTimeAsync(60_000));
  jest.useRealTimers();
});

test.each<[OfflineReason, RegExp, string]>([
  ['connecting', /trwa dłużej niż zwykle/, 'Łączenie…'],
  ['noConnection', /Sprawdź internet/, 'Spróbuj ponownie'],
  ['storage', /To nie jest problem z internetem/, 'Spróbuj ponownie'],
])('%s: ekran mówi, co się stało', async (reason, message, button) => {
  await open(reason);
  expect(shows(message)).toBe(true);
  expect(shows(new RegExp(`^${button}$`))).toBe(true);
  if (reason !== 'noConnection') expect(shows(/Sprawdź internet/)).toBe(false);
});

test('tekst zmienia się, gdy próba w końcu się nie uda', async () => {
  await open('connecting');
  await act(() => jest.advanceTimersByTimeAsync(60_000));
  expect(shows(/trwa dłużej niż zwykle/)).toBe(false);
  expect(shows(/Sprawdź internet/)).toBe(true);
});

test('wylogowanie najpierw mówi, co zostanie na serwerze', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation();
  await open('noConnection');
  await fireEvent.press(screen.getByText('Wyloguj się'));
  expect(getAuthStatus()).toBe('offline');
  const [, message, buttons] = alert.mock.calls[0];
  expect(message).toMatch(/Twoje urządzenia/);
  expect(message).toMatch(/Powiadomienia/);

  await act(async () => buttons?.find((button) => button.text === 'Wyloguj się')?.onPress?.());
  expect(getAuthStatus()).toBe('signedOut');
});
