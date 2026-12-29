import { act, renderHook } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import * as SplashScreen from 'expo-splash-screen';
import { AppState, type AppStateStatus } from 'react-native';
import Toast from 'react-native-toast-message';

import { clearSession, getAccessToken, getAuthStatus, getOfflineReason, setAuthStatus } from '@/api/client';
import { readRefreshToken, saveRefreshToken } from '@/api/refreshToken';
import { signOut } from '@/api/session';
import { useAuthBootstrap } from '@/hooks/useAuthBootstrap';
import { startReconnecting } from '@/hooks/useReconnect';

import { deferred, type FakeRequest, type Reply, startFakeServer } from '@/test/android/fakeServer';

jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(async () => true),
  hideAsync: jest.fn(async () => undefined),
}));
jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: { signOut: jest.fn(async () => null) },
}));

const REFRESH = '/api/auth/session_token';
const HTML = '<!DOCTYPE html><h1>502 Bad Gateway</h1>';
const TOKENS: Reply = { status: 200, data: { access_token: 'access-2', refresh_token: 'refresh-2' } };
const UNAUTHORIZED: Reply = { status: 401, data: { detail: 'Sesja wygasła' } };

let requests: FakeRequest[];
/** Odpowiedź serwera, którą test może zmienić w dowolnej chwili. */
let reply: Reply | Promise<Reply>;
/** Zdarzenia AppState, na które coś teraz czeka. */
let appListeners: { type: string; handler: (state: AppStateStatus) => void }[];

const emit = (type: 'change' | 'focus', state: AppStateStatus) => {
  AppState.currentState = state;
  [...appListeners].forEach((listener) => listener.type === type && listener.handler(state));
};
const wait = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));

/** Start aplikacji z tokenem zapisanym wcześniej w telefonie. */
async function startApp(token: string | null = 'refresh-1') {
  if (token) await saveRefreshToken(token);
  setAuthStatus('unknown');
  jest.clearAllMocks();
  const { result, unmount } = await renderHook(() => useAuthBootstrap());
  await wait(0);
  return { status: () => result.current, unmount };
}

beforeEach(async () => {
  jest.useFakeTimers();
  // Bez losowego dodatku do przerw.
  jest.spyOn(Math, 'random').mockReturnValue(0);
  appListeners = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((type, handler) => {
    const listener = { type, handler };
    appListeners.push(listener);
    return { remove: () => void appListeners.splice(appListeners.indexOf(listener), 1) } as never;
  });
  AppState.currentState = 'active';
  await clearSession();
  reply = 'offline';
  requests = startFakeServer(() => reply);
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('start aplikacji', () => {
  test.each<[string, Reply]>([
    ['brak sieci', 'offline'],
    ['błąd serwera', { status: 500, data: 'Internal Server Error' }],
    ['strona HTML z kodem 502', { status: 502, data: HTML }],
    ['strona HTML z kodem 200', { status: 200, data: HTML }],
  ])('%s nie wylogowuje: token zostaje, a splash znika', async (_name, answer) => {
    reply = answer;
    const app = await startApp();

    expect(app.status()).toBe('offline');
    expect(await readRefreshToken()).toBe('refresh-1');
    expect(SplashScreen.hideAsync).toHaveBeenCalled();
    // Komunikat jest na ekranie, więc toast by go tylko powtarzał.
    expect(Toast.show).not.toHaveBeenCalled();
  });

  test('odrzucony token wylogowuje z komunikatem', async () => {
    reply = UNAUTHORIZED;
    const app = await startApp();

    expect(app.status()).toBe('signedOut');
    expect(await readRefreshToken()).toBeNull();
    expect(Toast.show).toHaveBeenCalledWith(expect.objectContaining({ text1: 'Sesja wygasła' }));
  });

  test('bez tokenu od razu widać ekran powitalny, bez zapytania i komunikatu', async () => {
    const app = await startApp(null);

    expect(app.status()).toBe('signedOut');
    expect(requests).toHaveLength(0);
    expect(Toast.show).not.toHaveBeenCalled();
  });

  test('serwer odpowiada dopiero po 17 s: ten sam token, jedno zapytanie i dalej zalogowany', async () => {
    const slow = deferred<Reply>();
    reply = slow.promise;
    const app = await startApp();
    await wait(4_900);
    expect(app.status()).toBe('unknown');

    // Splash ustępuje ekranowi, ale zapytanie trwa: serwer mógł już wymienić token.
    await wait(100);
    expect(app.status()).toBe('offline');
    expect(getOfflineReason()).toBe('connecting');
    expect(SplashScreen.hideAsync).toHaveBeenCalled();

    const onConnecting = jest.fn();
    const { retryNow, stop } = startReconnecting(onConnecting);
    expect(onConnecting).toHaveBeenLastCalledWith(true);
    retryNow();
    await wait(12_000);
    slow.resolve(TOKENS);
    await wait(500);

    expect(app.status()).toBe('signedIn');
    expect(requests).toHaveLength(1);
    expect(await readRefreshToken()).toBe('refresh-2');
    expect(Toast.show).not.toHaveBeenCalled();
    stop();
  });

  test('serwer, który w ogóle nie odpowiada: po minucie brak połączenia i kolejne próby', async () => {
    reply = new Promise<Reply>(() => undefined);
    const app = await startApp();
    await wait(5_000);
    const { stop } = startReconnecting(jest.fn());
    await wait(55_000);

    expect(app.status()).toBe('offline');
    expect(getOfflineReason()).toBe('noConnection');
    expect(requests).toHaveLength(1);

    reply = TOKENS;
    await wait(3_000);
    expect(app.status()).toBe('signedIn');
    stop();
  });

  describe('nieczytelny SecureStore', () => {
    const readItem = jest.mocked(SecureStore.getItemAsync).getMockImplementation();
    afterEach(() => void jest.mocked(SecureStore.getItemAsync).mockImplementation(readItem));
    beforeEach(async () => {
      reply = TOKENS;
      await saveRefreshToken('refresh-1');
      jest.mocked(SecureStore.getItemAsync).mockRejectedValue(new Error('Keystore'));
    });

    test('nie wylogowuje i nie udaje braku internetu, a gdy znów działa, wraca ta sama sesja', async () => {
      const app = await startApp(null);
      const { stop } = startReconnecting(jest.fn());
      await wait(5 * 60_000);

      expect(app.status()).toBe('offline');
      expect(getOfflineReason()).toBe('storage');
      expect(requests).toHaveLength(0);
      // Powód jest na ekranie, a toast wracałby przy każdej próbie.
      expect(Toast.show).not.toHaveBeenCalled();

      jest.mocked(SecureStore.getItemAsync).mockImplementation(readItem);
      await wait(31_000);
      expect(app.status()).toBe('signedIn');
      stop();
    });

    test('wylogowanie w trakcie odczytu zostaje wylogowaniem', async () => {
      const app = await startApp(null);
      const reading = deferred<void>();
      jest.mocked(SecureStore.getItemAsync).mockImplementation(async () => {
        await reading.promise;
        throw new Error('Keystore');
      });
      const { retryNow, stop } = startReconnecting(jest.fn());
      retryNow();
      await wait(0);
      await act(() => signOut());
      reading.resolve();
      await wait(1_000);

      expect(app.status()).toBe('signedOut');
      stop();
    });
  });
});

describe('ponawianie połączenia', () => {
  const onConnecting = jest.fn();
  let reconnecting: ReturnType<typeof startReconnecting>;

  beforeEach(async () => {
    await startApp();
    requests.length = 0;
    reconnecting = startReconnecting(onConnecting);
  });
  afterEach(() => reconnecting.stop());

  test('przerwy rosną od 2 do 30 sekund', async () => {
    const times: number[] = [];
    const start = Date.now();
    requests = startFakeServer(() => {
      times.push(Math.round((Date.now() - start) / 500) / 2);
      return 'offline';
    });
    await wait(125_000);

    // Każda próba trwa co najmniej 0,5 s.
    const pauses = times.map((time, index) => time - (index ? times[index - 1] + 0.5 : 0));
    expect(pauses).toEqual([2, 4, 8, 16, 30, 30, 30]);
  });

  test('gdy serwer wróci, przywraca tę samą sesję i przestaje próbować', async () => {
    await wait(2_000);
    expect(getAuthStatus()).toBe('offline');
    reply = TOKENS;
    await wait(5_000);

    expect(getAuthStatus()).toBe('signedIn');
    expect(getAccessToken()).toBe('access-2');
    expect(await readRefreshToken()).toBe('refresh-2');

    await wait(120_000);
    // Tylko odświeżanie: żadnego logowania, czyli żadnej drugiej sesji.
    expect(requests.map((request) => request.path)).toEqual([REFRESH, REFRESH]);
    expect(requests.map((request) => request.headers.get('refresh-token'))).toEqual(['refresh-1', 'refresh-1']);
  });

  test('gdy serwer odrzuci token, wylogowuje i przestaje próbować', async () => {
    reply = UNAUTHORIZED;
    await wait(120_000);

    expect(getAuthStatus()).toBe('signedOut');
    expect(requests).toHaveLength(1);
    expect(Toast.show).toHaveBeenCalledWith(expect.objectContaining({ text1: 'Sesja wygasła' }));
  });

  test('w tle nie próbuje, a po powrocie robi to od razu', async () => {
    emit('change', 'background');
    await wait(120_000);
    expect(requests).toHaveLength(0);

    emit('change', 'active');
    await wait(0);
    expect(requests).toHaveLength(1);
  });

  test('próba, która skończyła się w tle, nie planuje następnej', async () => {
    const slow = deferred<Reply>();
    reply = slow.promise;
    await wait(2_000);
    emit('change', 'background');
    slow.resolve('offline');
    await wait(120_000);
    expect(requests).toHaveLength(1);
  });

  test('zamknięcie panelu szybkich ustawień próbuje od razu i liczy przerwy od nowa', async () => {
    await wait(20_000);
    requests.length = 0;

    emit('focus', 'active');
    await wait(0);
    expect(requests).toHaveLength(1);
    await wait(2_500);
    expect(requests).toHaveLength(2);
  });

  test('przycisk, powrót do aplikacji i zegar naraz to jedno zapytanie', async () => {
    const slow = deferred<Reply>();
    reply = slow.promise;
    reconnecting.retryNow();
    reconnecting.retryNow();
    emit('change', 'active');
    emit('focus', 'active');
    await wait(10_000);
    expect(requests).toHaveLength(1);

    slow.resolve(TOKENS);
    await wait(0);
    expect(getAuthStatus()).toBe('signedIn');
    expect(requests).toHaveLength(1);
  });

  test('pokazuje trwającą próbę przez co najmniej pół sekundy', async () => {
    onConnecting.mockClear();
    reconnecting.retryNow();
    await wait(400);
    reconnecting.retryNow();
    expect(onConnecting.mock.calls).toEqual([[true]]);
    await wait(100);
    expect(onConnecting.mock.calls).toEqual([[true], [false]]);
  });

  test('po zamknięciu ekranu nic już nie działa', async () => {
    reconnecting.stop();
    await wait(120_000);
    expect(requests).toHaveLength(0);
    expect(appListeners).toHaveLength(0);
  });

  test('ekran zamknięty w trakcie próby nie dostaje jej wyniku', async () => {
    reconnecting.retryNow();
    onConnecting.mockClear();
    reconnecting.stop();
    await wait(120_000);
    expect(requests).toHaveLength(1);
    expect(onConnecting).not.toHaveBeenCalled();
  });
});

describe('wylogowanie bez połączenia', () => {
  test('usuwa token i mówi, że serwer o tym nie wie', async () => {
    const app = await startApp();
    requests.length = 0;
    await act(() => signOut());

    expect(app.status()).toBe('signedOut');
    expect(await readRefreshToken()).toBeNull();
    expect(requests).toHaveLength(0);
    expect(Toast.show).toHaveBeenCalledTimes(1);
    expect(Toast.show).toHaveBeenCalledWith(expect.objectContaining({ text1: 'Wylogowano tylko w aplikacji' }));
  });

  test('próba, która właśnie trwa, nie loguje z powrotem', async () => {
    const app = await startApp();
    const slow = deferred<Reply>();
    reply = slow.promise;
    const { retryNow, stop } = startReconnecting(jest.fn());
    retryNow();
    await wait(0);

    await act(() => signOut());
    slow.resolve(TOKENS);
    await wait(1_000);

    expect(app.status()).toBe('signedOut');
    expect(getAccessToken()).toBeNull();
    expect(await readRefreshToken()).toBeNull();
    stop();
  });
});
