import * as SecureStore from 'expo-secure-store';
import Toast from 'react-native-toast-message';

import { getAccountBlock } from '@/api/accountBlock';
import {
  api,
  clearSession,
  getAccessToken,
  getAuthStatus,
  getErrorMessage,
  refreshSession,
  refreshSessionOrExpire,
  setOnSessionExpired,
  storeSession,
} from '@/api/client';
import { readRefreshToken } from '@/api/refreshToken';

import { deferred, type FakeRequest, type Reply, settle, startFakeServer } from '@/test/android/fakeServer';

const REFRESH = '/api/auth/session_token';
const UNAUTHORIZED: Reply = { status: 401, data: { detail: 'Token wygasł' } };

const bearer = (request: FakeRequest) => request.headers.get('Authorization');
const only = (requests: FakeRequest[], path: string) => requests.filter((request) => request.path === path);

/**
 * Serwer jak prawdziwy backend: rotuje refresh token przy każdym odświeżeniu, a zwykłe zapytania
 * przyjmuje tylko z najnowszym access tokenem.
 */
function rotatingServer({ access = 'access-1', refresh = 'refresh-1' } = {}) {
  let generation = 1;
  return startFakeServer((request) => {
    if (request.path === REFRESH) {
      if (request.headers.get('refresh-token') !== refresh) return UNAUTHORIZED;
      generation += 1;
      access = `access-${generation}`;
      refresh = `refresh-${generation}`;
      return { status: 200, data: { access_token: access, refresh_token: refresh } };
    }
    return bearer(request) === `Bearer ${access}` ? { status: 200, data: { path: request.path } } : UNAUTHORIZED;
  });
}

const onExpired = jest.fn();

beforeEach(async () => {
  await clearSession();
  jest.clearAllMocks();
  setOnSessionExpired(onExpired);
});

describe('zapis tokenów', () => {
  test('refresh token trafia do SecureStore, a access token tylko do pamięci i nagłówka', async () => {
    const requests = rotatingServer();
    await storeSession({ access_token: 'access-1', refresh_token: 'refresh-1' });

    expect(getAuthStatus()).toBe('signedIn');
    expect(await readRefreshToken()).toBe('refresh-1');
    expect(JSON.stringify(jest.mocked(SecureStore.setItemAsync).mock.calls)).not.toContain('access-1');

    await api.get('/api/user/me');
    expect(bearer(requests[0])).toBe('Bearer access-1');
  });

  test.each([{}, { access_token: 'a' }, { refresh_token: 'r' }, { access_token: ' ', refresh_token: 'r' }])(
    'niepełna odpowiedź %j nie loguje',
    async (data) => {
      await expect(storeSession(data)).rejects.toThrow('Serwer nie zwrócił poprawnych tokenów.');
      expect(getAuthStatus()).toBe('signedOut');
      expect(getAccessToken()).toBeNull();
      expect(await readRefreshToken()).toBeNull();
    },
  );

  test('token spod starego klucza jest przenoszony pod nowy', async () => {
    await SecureStore.setItemAsync('refreshToken', 'stary');

    expect(await readRefreshToken()).toBe('stary');
    expect(await SecureStore.getItemAsync('refresh_token')).toBe('stary');
    expect(await SecureStore.getItemAsync('refreshToken')).toBeNull();
  });

  test('nowy klucz ma pierwszeństwo przed starym', async () => {
    await SecureStore.setItemAsync('refreshToken', 'stary');
    await SecureStore.setItemAsync('refresh_token', 'nowy');
    expect(await readRefreshToken()).toBe('nowy');
  });

  test('clearSession usuwa token spod obu kluczy i zdejmuje nagłówek', async () => {
    const requests = rotatingServer();
    await storeSession({ access_token: 'access-1', refresh_token: 'refresh-1' });
    await SecureStore.setItemAsync('refreshToken', 'stary');

    await clearSession();

    expect(await readRefreshToken()).toBeNull();
    expect(getAuthStatus()).toBe('signedOut');
    await expect(api.get('/api/user/me')).rejects.toThrow();
    expect(bearer(requests[0])).toBeFalsy();
  });
});

describe('refreshSession', () => {
  test('wymienia parę tokenów, a następne odświeżenie używa już nowego', async () => {
    const requests = rotatingServer();
    await storeSession({ access_token: 'stary', refresh_token: 'refresh-1' });

    expect(await refreshSession()).toBe('ok');
    expect(getAccessToken()).toBe('access-2');
    expect(await readRefreshToken()).toBe('refresh-2');

    expect(await refreshSession()).toBe('ok');
    expect(requests.map((request) => request.headers.get('refresh-token'))).toEqual(['refresh-1', 'refresh-2']);
    expect(requests.every((request) => request.method === 'POST' && request.path === REFRESH)).toBe(true);
  });

  test('równoległe wywołania dzielą jedno zapytanie', async () => {
    const requests = rotatingServer();
    await storeSession({ access_token: 'stary', refresh_token: 'refresh-1' });

    const results = await Promise.all([refreshSession(), refreshSession(), refreshSession()]);

    expect(results).toEqual(['ok', 'ok', 'ok']);
    expect(requests).toHaveLength(1);
  });

  test('401 kończy sesję: token znika, a użytkownik jest wylogowany', async () => {
    startFakeServer(() => UNAUTHORIZED);
    await storeSession({ access_token: 'access-1', refresh_token: 'odrzucony' });

    expect(await refreshSession()).toBe('expired');
    expect(await readRefreshToken()).toBeNull();
    expect(getAccessToken()).toBeNull();
    expect(getAuthStatus()).toBe('signedOut');
  });

  test.each<[string, Reply]>([
    ['brak sieci', 'offline'],
    ['błąd serwera', { status: 503 }],
    ['strona HTML zamiast odpowiedzi', { status: 200, data: '<!DOCTYPE html>' }],
    ['odpowiedź bez tokenów', { status: 200, data: {} }],
  ])('%s zostawia token i nie wylogowuje', async (_name, reply) => {
    const requests = startFakeServer(() => reply);
    await storeSession({ access_token: 'access-1', refresh_token: 'refresh-1' });

    expect(await refreshSession()).toBe('failed');
    expect(await readRefreshToken()).toBe('refresh-1');
    expect(getAuthStatus()).toBe('signedIn');

    // Nieudana próba nie blokuje następnej.
    await refreshSession();
    expect(requests).toHaveLength(2);
  });

  test('bez zapisanego tokenu nie pyta serwera', async () => {
    const requests = rotatingServer();
    expect(await refreshSession()).toBe('expired');
    expect(requests).toHaveLength(0);
  });

  test('gdy token zniknął z telefonu, wylogowuje zamiast zostawić w aplikacji bez wyjścia', async () => {
    startFakeServer(() => UNAUTHORIZED);
    await storeSession({ access_token: 'wygasły', refresh_token: 'refresh-1' });
    await SecureStore.deleteItemAsync('refresh_token');

    await expect(api.get('/api/user/me')).rejects.toThrow();
    expect(getAuthStatus()).toBe('signedOut');
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  const NEW_TOKENS: Reply = { status: 200, data: { access_token: 'access-2', refresh_token: 'refresh-2' } };

  test.each<[string, Reply]>([
    ['nowymi tokenami', NEW_TOKENS],
    ['401', UNAUTHORIZED],
    ['brakiem sieci', 'offline'],
  ])('odpowiedź z %s po wylogowaniu i nowym logowaniu nie rusza nowej sesji', async (_name, late) => {
    const reply = deferred<Reply>();
    startFakeServer(() => reply.promise);
    await storeSession({ access_token: 'access-1', refresh_token: 'refresh-1' });
    const refreshing = refreshSessionOrExpire();
    await settle();

    await clearSession();
    await storeSession({ access_token: 'inny-access', refresh_token: 'inny-refresh' });
    reply.resolve(late);

    expect(await refreshing).toBe('cancelled');
    expect(getAuthStatus()).toBe('signedIn');
    expect(getAccessToken()).toBe('inny-access');
    expect(await readRefreshToken()).toBe('inny-refresh');
    expect(onExpired).not.toHaveBeenCalled();
    expect(Toast.show).not.toHaveBeenCalled();
  });

  test('wylogowanie, zanim zapytanie wyszło, niczego już nie wysyła', async () => {
    const requests = rotatingServer();
    await storeSession({ access_token: 'access-1', refresh_token: 'refresh-1' });
    const refreshing = refreshSessionOrExpire();
    await clearSession();

    expect(await refreshing).toBe('cancelled');
    expect(requests).toHaveLength(0);
    expect(onExpired).not.toHaveBeenCalled();
  });

  test('wylogowanie w chwili zapisu nowych tokenów wygrywa', async () => {
    startFakeServer(() => NEW_TOKENS);
    await storeSession({ access_token: 'access-1', refresh_token: 'refresh-1' });
    const saving = deferred<void>();
    jest.mocked(SecureStore.setItemAsync).mockReturnValueOnce(saving.promise);
    const refreshing = refreshSession();
    await settle();

    await clearSession();
    saving.resolve();

    expect(await refreshing).toBe('cancelled');
    expect(getAuthStatus()).toBe('signedOut');
    expect(getAccessToken()).toBeNull();
    expect(await readRefreshToken()).toBeNull();
  });
});

describe('awaria SecureStore', () => {
  test('niezapisany nowy token działa do zamknięcia aplikacji, a następny zapis go zastępuje', async () => {
    const requests = rotatingServer();
    await storeSession({ access_token: 'access-1', refresh_token: 'refresh-1' });
    jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error('Keystore'));

    expect(await refreshSession()).toBe('ok');
    expect(getAccessToken()).toBe('access-2');
    expect(await SecureStore.getItemAsync('refresh_token')).toBe('refresh-1');
    expect(Toast.show).toHaveBeenCalledWith(expect.objectContaining({ text1: 'Nie udało się zapisać sesji' }));

    expect(await refreshSession()).toBe('ok');
    expect(requests.map((request) => request.headers.get('refresh-token'))).toEqual(['refresh-1', 'refresh-2']);
    expect(await SecureStore.getItemAsync('refresh_token')).toBe('refresh-3');
  });

  test('wylogowanie zapomina także token, którego nie udało się zapisać', async () => {
    rotatingServer();
    jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error('Keystore'));
    await storeSession({ access_token: 'access-1', refresh_token: 'refresh-1' });
    expect(await readRefreshToken()).toBe('refresh-1');

    await clearSession();
    expect(await readRefreshToken()).toBeNull();
  });

  test('błąd odczytu nie wylogowuje', async () => {
    const requests = rotatingServer();
    await storeSession({ access_token: 'access-1', refresh_token: 'refresh-1' });
    jest.mocked(SecureStore.getItemAsync).mockRejectedValueOnce(new Error('Keystore'));

    expect(await refreshSession()).toBe('failed');
    expect(getAuthStatus()).toBe('signedIn');
    expect(requests).toHaveLength(0);
  });

  test('gdy tokenu nie da się usunąć, wylogowuje i mówi, że został w telefonie', async () => {
    await storeSession({ access_token: 'access-1', refresh_token: 'refresh-1' });
    jest.mocked(SecureStore.deleteItemAsync).mockRejectedValueOnce(new Error('Keystore'));

    await clearSession();
    expect(getAuthStatus()).toBe('signedOut');
    expect(getAccessToken()).toBeNull();
    expect(Toast.show).toHaveBeenCalledWith(
      expect.objectContaining({ text1: 'Nie udało się usunąć sesji z telefonu' }),
    );
  });
});

describe('401 na zapytanie z poprzedniej sesji', () => {
  test('po wylogowaniu nie mówi, że sesja wygasła', async () => {
    const late = deferred<Reply>();
    startFakeServer(() => late.promise);
    await storeSession({ access_token: 'access-1', refresh_token: 'refresh-1' });
    const old = api.get('/api/user/me').catch((error) => error);
    await settle();
    await clearSession();
    late.resolve(UNAUTHORIZED);

    expect(await old).toMatchObject({ response: { status: 401 } });
    expect(onExpired).not.toHaveBeenCalled();
  });

  test('nie przerywa trwającego logowania', async () => {
    const late = deferred<Reply>();
    const requests = startFakeServer(() => late.promise);
    await storeSession({ access_token: 'access-1', refresh_token: 'refresh-1' });
    const old = expect(api.get('/api/user/me')).rejects.toMatchObject({ response: { status: 401 } });
    await settle();
    await clearSession();

    // Odpowiedź przychodzi akurat wtedy, gdy nowe tokeny zapisują się w telefonie.
    const saving = deferred<void>();
    jest.mocked(SecureStore.setItemAsync).mockReturnValueOnce(saving.promise);
    const signingIn = storeSession({ access_token: 'inny-access', refresh_token: 'inny-refresh' });
    late.resolve(UNAUTHORIZED);
    await old;
    saving.resolve();
    await signingIn;

    expect(getAuthStatus()).toBe('signedIn');
    expect(getAccessToken()).toBe('inny-access');
    expect(requests).toHaveLength(1);
  });

  test('nie jest powtarzane na koncie osoby, która zalogowała się po niej', async () => {
    const late = deferred<Reply>();
    const requests = startFakeServer((request) =>
      bearer(request) === 'Bearer access-1'
        ? late.promise
        : { status: 200, data: { access_token: 'inny-access-2', refresh_token: 'inny-refresh-2' } },
    );
    await storeSession({ access_token: 'access-1', refresh_token: 'refresh-1' });
    const old = api.post('/api/listing/', { title: 'Zeszyt' }).catch((error) => error);
    await settle();
    await clearSession();
    await storeSession({ access_token: 'inny-access', refresh_token: 'inny-refresh' });
    late.resolve(UNAUTHORIZED);

    expect(await old).toMatchObject({ response: { status: 401 } });
    expect(requests.map((request) => request.path)).toEqual(['/api/listing/']);
    expect(await readRefreshToken()).toBe('inny-refresh');
  });
});

describe('zapytanie z odpowiedzią 401', () => {
  test('odświeża sesję i powtarza to samo zapytanie z nowym tokenem', async () => {
    const requests = rotatingServer();
    await storeSession({ access_token: 'wygasły', refresh_token: 'refresh-1' });

    const response = await api.post('/api/user/profile', { username: 'ala' }, { params: { a: 1 } });

    expect(response.data).toEqual({ path: '/api/user/profile' });
    expect(requests.map((request) => request.path)).toEqual(['/api/user/profile', REFRESH, '/api/user/profile']);
    expect(requests.map(bearer)).toEqual(['Bearer wygasły', undefined, 'Bearer access-2']);
    expect(requests[2]).toMatchObject({ method: 'POST', body: { username: 'ala' }, params: { a: 1 } });
    expect(onExpired).not.toHaveBeenCalled();
  });

  test('kilka zapytań naraz odświeża sesję raz i wszystkie się udają', async () => {
    const requests = rotatingServer();
    await storeSession({ access_token: 'wygasły', refresh_token: 'refresh-1' });

    const responses = await Promise.all(['/api/a', '/api/b', '/api/c'].map((path) => api.get(path)));

    expect(responses.map((response) => response.data.path)).toEqual(['/api/a', '/api/b', '/api/c']);
    expect(only(requests, REFRESH)).toHaveLength(1);
    expect(await readRefreshToken()).toBe('refresh-2');
  });

  test('401, które przyszło już po odświeżeniu, nie odświeża drugi raz', async () => {
    const late = deferred<Reply>();
    let refreshes = 0;
    const requests = startFakeServer((request) => {
      if (request.path === REFRESH) {
        refreshes += 1;
        return { status: 200, data: { access_token: `nowy-${refreshes}`, refresh_token: `refresh-${refreshes + 1}` } };
      }
      if (bearer(request) === 'Bearer nowy-1') return { status: 200, data: { path: request.path } };
      return request.path === '/api/b' ? late.promise : UNAUTHORIZED;
    });
    await storeSession({ access_token: 'wygasły', refresh_token: 'refresh-1' });

    const second = api.get('/api/b');
    await api.get('/api/a');
    late.resolve(UNAUTHORIZED);

    expect((await second).data).toEqual({ path: '/api/b' });
    expect(only(requests, REFRESH)).toHaveLength(1);
    expect(await readRefreshToken()).toBe('refresh-2');
  });

  test('zapytanie, które dołączyło w trakcie odświeżania, czeka na ten sam wynik', async () => {
    const reply = deferred<Reply>();
    const requests = startFakeServer((request) => {
      if (request.path === REFRESH) return reply.promise;
      return bearer(request) === 'Bearer nowy' ? { status: 200 } : UNAUTHORIZED;
    });
    await storeSession({ access_token: 'wygasły', refresh_token: 'refresh-1' });

    const first = api.get('/api/a');
    await settle();
    const second = api.get('/api/b');
    await settle();
    reply.resolve({ status: 200, data: { access_token: 'nowy', refresh_token: 'refresh-2' } });

    await Promise.all([first, second]);
    expect(only(requests, REFRESH)).toHaveLength(1);
  });

  test('powtarza tylko raz, nawet gdy nowy token też dostaje 401', async () => {
    const requests = startFakeServer((request) =>
      request.path === REFRESH
        ? { status: 200, data: { access_token: 'nowy', refresh_token: 'refresh-2' } }
        : UNAUTHORIZED,
    );
    await storeSession({ access_token: 'wygasły', refresh_token: 'refresh-1' });

    await expect(api.get('/api/user/me')).rejects.toMatchObject({ response: { status: 401 } });
    expect(only(requests, '/api/user/me')).toHaveLength(2);
    expect(only(requests, REFRESH)).toHaveLength(1);
  });

  test('odrzucony refresh token wylogowuje i zgłasza wygaśnięcie sesji', async () => {
    const requests = startFakeServer(() => UNAUTHORIZED);
    await storeSession({ access_token: 'wygasły', refresh_token: 'odrzucony' });

    await expect(api.get('/api/user/me')).rejects.toMatchObject({ response: { status: 401 } });
    expect(only(requests, '/api/user/me')).toHaveLength(1);
    expect(getAuthStatus()).toBe('signedOut');
    expect(await readRefreshToken()).toBeNull();
    expect(onExpired).toHaveBeenCalledTimes(1);
  });

  test('brak sieci przy odświeżaniu nie wylogowuje, tylko pokazuje komunikat', async () => {
    startFakeServer((request) => (request.path === REFRESH ? 'offline' : UNAUTHORIZED));
    await storeSession({ access_token: 'wygasły', refresh_token: 'refresh-1' });

    await expect(api.get('/api/user/me')).rejects.toMatchObject({ response: { status: 401 } });
    expect(getAuthStatus()).toBe('signedIn');
    expect(await readRefreshToken()).toBe('refresh-1');
    expect(onExpired).not.toHaveBeenCalled();
    expect(Toast.show).toHaveBeenCalledWith(expect.objectContaining({ text1: 'Nie udało się odświeżyć sesji' }));
  });

  // 401 z tych adresów znaczy „złe hasło” albo „zły kod”, a nie „token wygasł”.
  test.each([
    '/api/auth/login',
    '/api/auth/google',
    '/api/auth/register',
    '/api/auth/register/new-otp',
    '/api/auth/verify-email',
    '/api/auth/reset-password',
    '/api/auth/reset-password/verify',
    '/api/auth/gorkaapi/token',
  ])('%s nie odświeża sesji', async (path) => {
    const requests = startFakeServer(() => UNAUTHORIZED);
    await storeSession({ access_token: 'access-1', refresh_token: 'refresh-1' });

    await expect(api.post(path, {})).rejects.toMatchObject({ response: { status: 401 } });
    expect(requests).toHaveLength(1);
    expect(getAuthStatus()).toBe('signedIn');
  });

  test.each([
    '/api/auth/logout',
    '/api/auth/logout/device',
    '/api/auth/gorkaapi/verify',
    '/api/auth/gorkaapi/verify/complete',
    '/api/auth/change-password',
    '/api/auth/linked-accounts',
    '/api/auth/google/link',
  ])('%s wymaga zalogowania, więc odświeża i powtarza', async (path) => {
    const requests = rotatingServer();
    await storeSession({ access_token: 'wygasły', refresh_token: 'refresh-1' });

    await api.post(path, {});
    expect(requests.map((request) => request.path)).toEqual([path, REFRESH, path]);
  });

  test.each<Reply>([{ status: 403 }, { status: 500 }, 'offline'])('%j nie odświeża sesji', async (reply) => {
    const requests = startFakeServer(() => reply);
    await storeSession({ access_token: 'access-1', refresh_token: 'refresh-1' });

    await expect(api.get('/api/user/me')).rejects.toThrow();
    expect(requests).toHaveLength(1);
  });
});

describe('blokada konta (403 z kodem)', () => {
  const blocked = (code: string): Reply => ({ status: 403, data: { detail: { code, message: 'Uzupełnij profil.' } } });

  test('zapamiętuje blokadę, a wylogowanie ją zdejmuje', async () => {
    startFakeServer(() => blocked('ACCOUNT_NOT_CREATED'));
    await storeSession({ access_token: 'access-1', refresh_token: 'refresh-1' });

    await expect(api.get('/api/user/me')).rejects.toThrow();
    expect(getAccountBlock()).toEqual({ code: 'ACCOUNT_NOT_CREATED', message: 'Uzupełnij profil.' });

    await clearSession();
    expect(getAccountBlock()).toBeNull();
  });

  test.each([
    ['/api/user/me', 'NIEZNANY_KOD'],
    ['/api/auth/login', 'ACCOUNT_NOT_VERIFIED'],
  ])('%s z kodem %s nie przełącza ekranu', async (path, code) => {
    startFakeServer(() => blocked(code));
    await storeSession({ access_token: 'access-1', refresh_token: 'refresh-1' });

    await expect(api.post(path)).rejects.toThrow();
    expect(getAccountBlock()).toBeNull();
  });
});

describe('getErrorMessage', () => {
  const messageFor = async (reply: Reply) => {
    startFakeServer(() => reply);
    const error = await api.get('/api/x').catch((reason: unknown) => reason);
    return getErrorMessage(error, 'Nie udało się');
  };

  test.each<[Reply, string]>([
    ['offline', 'Brak połączenia z serwerem. Spróbuj ponownie.'],
    [{ status: 400, data: { detail: 'Zły kod' } }, 'Zły kod'],
    [{ status: 409, data: { detail: { code: 'X', message: 'Zajęte' } } }, 'Zajęte'],
    [{ status: 422, data: { detail: [{ msg: 'Field required' }] } }, 'Nie udało się (HTTP 422).'],
    [{ status: 502, data: '<html>' }, 'Nie udało się (HTTP 502).'],
  ])('%j', async (reply, expected) => {
    expect(await messageFor(reply)).toBe(expected);
  });
});
