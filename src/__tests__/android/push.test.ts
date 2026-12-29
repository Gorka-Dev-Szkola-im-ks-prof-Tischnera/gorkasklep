import { renderHook } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { AppState, type AppStateStatus } from 'react-native';

import { type AuthStatus, clearSession, storeSession } from '@/api/client';
import { registerPush, unregisterPush } from '@/api/push';
import { usePushNotifications } from '@/hooks/usePushNotifications';

import { type FakeRequest, startFakeServer } from '@/test/android/fakeServer';

jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 4 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getDevicePushTokenAsync: jest.fn(async () => ({ type: 'android', data: 'fcm-1' })),
  dismissAllNotificationsAsync: jest.fn(async () => undefined),
  unregisterForNotificationsAsync: jest.fn(async () => undefined),
  addPushTokenListener: jest.fn(() => ({ remove: () => undefined })),
  useLastNotificationResponse: () => null,
}));
jest.mock('expo-router', () => ({ usePathname: () => '/' }));

const unregister = jest.mocked(Notifications.unregisterForNotificationsAsync);
const wait = (ms: number) => jest.advanceTimersByTimeAsync(ms);

let requests: FakeRequest[];
let onAppState: ((state: AppStateStatus) => void) | undefined;
let stop: (() => void) | undefined;

beforeEach(async () => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  jest.spyOn(console, 'log').mockImplementation();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
    onAppState = handler as typeof onAppState;
    return { remove: () => (onAppState = undefined) } as never;
  });
  await clearSession();
  requests = startFakeServer(() => ({ status: 200, data: {} }));
  // FCM bez internetu odrzuca usunięcie tokenu.
  unregister.mockRejectedValue(new Error('SERVICE_NOT_AVAILABLE'));
});
afterEach(() => {
  stop?.();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('wylogowanie bez internetu', () => {
  test('po powrocie do aplikacji z internetem telefon przestaje dostawać powiadomienia', async () => {
    stop = unregisterPush();
    await wait(0);
    expect(unregister).toHaveBeenCalledTimes(1);

    unregister.mockResolvedValue();
    onAppState?.('background');
    await wait(0);
    expect(unregister).toHaveBeenCalledTimes(1);
    onAppState?.('active');
    await wait(0);
    expect(unregister).toHaveBeenCalledTimes(2);

    // Udało się, więc to koniec prób.
    expect(onAppState).toBeUndefined();
    await wait(10 * 60_000);
    expect(unregister).toHaveBeenCalledTimes(2);
  });

  test('gdy aplikacja zostaje otwarta, próbuje sama, a do logów pisze raz', async () => {
    stop = unregisterPush();
    await wait(65_000);
    expect(unregister).toHaveBeenCalledTimes(3);
    expect(console.log).toHaveBeenCalledTimes(1);
  });

  test('następne logowanie kończy próby i nie traci swojego tokenu', async () => {
    stop = unregisterPush();
    await wait(0);
    let failSlowly!: () => void;
    unregister.mockReturnValueOnce(new Promise((_resolve, reject) => (failSlowly = () => reject(new Error('IO')))));
    onAppState?.('active');
    await wait(0);

    await storeSession({ access_token: 'access-1', refresh_token: 'refresh-1' });
    stop();
    registerPush();
    failSlowly();
    await wait(10 * 60_000);

    expect(unregister).toHaveBeenCalledTimes(2);
    expect(requests).toMatchObject([{ method: 'PUT', path: '/api/user/push-token', body: { token: 'fcm-1' } }]);
  });

  test('zalogowanie w aplikacji kończy próby samo', async () => {
    const hook = await renderHook(
      ({ status }: { status: AuthStatus }) => usePushNotifications(status, status === 'signedIn'),
      { initialProps: { status: 'signedOut' } },
    );
    await wait(0);
    expect(unregister).toHaveBeenCalledTimes(1);

    await storeSession({ access_token: 'access-1', refresh_token: 'refresh-1' });
    await hook.rerender({ status: 'signedIn' });
    await wait(10 * 60_000);
    expect(unregister).toHaveBeenCalledTimes(1);
    expect(requests).toMatchObject([{ method: 'PUT', path: '/api/user/push-token' }]);
    await hook.unmount();
  });

  test('FCM, które długo nie odpowiada, nie dostaje kolejnych próśb', async () => {
    let answer!: () => void;
    unregister.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    stop = unregisterPush();
    await wait(5 * 60_000);
    answer();
    await wait(5 * 60_000);
    expect(unregister).toHaveBeenCalledTimes(1);
  });
});

test('bardzo szybkie zalogowanie nie zostawia na ekranie powiadomień poprzedniej osoby', async () => {
  unregister.mockResolvedValue();
  let token!: () => void;
  jest.mocked(Notifications.getDevicePushTokenAsync).mockReturnValueOnce(
    new Promise((resolve) => (token = () => resolve({ type: 'android', data: 'fcm-0' }))),
  );
  registerPush();
  await wait(0);
  unregisterPush()();
  registerPush();
  token();
  await wait(0);
  expect(Notifications.dismissAllNotificationsAsync).toHaveBeenCalledTimes(1);
  expect(requests.map(({ body }) => body)).toEqual([{ token: 'fcm-0' }, { token: 'fcm-1' }]);
});
