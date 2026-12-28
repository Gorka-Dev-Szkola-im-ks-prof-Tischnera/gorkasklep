import * as SecureStore from 'expo-secure-store';
import Toast from 'react-native-toast-message';

import { getAccountBlock } from '@/api/accountBlock';
import {
  api,
  clearSession,
  getAccessToken,
  getAuthStatus,
  refreshSession,
  setOnSessionExpired,
  storeSession,
} from '@/api/client';
import { readRefreshToken } from '@/api/refreshToken';
import { on, requestsTo, resetServer } from '@/test/server';

const REFRESH = 'POST /api/auth/session_token';
const newTokens = { status: 200, data: { access_token: 'nowy', refresh_token: 'r2' } };
const expired = jest.fn();

beforeEach(async () => {
  jest.clearAllMocks();
  resetServer();
  await storeSession({ access_token: 'stary', refresh_token: 'r1' });
  setOnSessionExpired(expired);
});
afterEach(clearSession);

/** Endpoint, który przyjmuje tylko odświeżony token. */
function onProtected(route: string) {
  on(route, ({ headers }) => ({ status: headers.get('Authorization') === 'Bearer nowy' ? 200 : 401 }));
}

test('równoległe 401 odświeżają sesję tylko raz i ponawiają zapytania', async () => {
  onProtected('GET /api/a');
  onProtected('GET /api/b');
  on(REFRESH, () => newTokens);
  const responses = await Promise.all([api.get('/api/a'), api.get('/api/b')]);
  expect(responses.map((response) => response.status)).toEqual([200, 200]);
  // Drugie użycie starego refresh tokenu backend uznałby za kradzież.
  expect(requestsTo(REFRESH)).toHaveLength(1);
  expect(requestsTo(REFRESH)[0].headers.get('refresh-token')).toBe('r1');
  expect(await readRefreshToken()).toBe('r2');
});

test('odrzucony refresh token wylogowuje i zgłasza wygaśnięcie', async () => {
  onProtected('GET /api/a');
  on(REFRESH, () => ({ status: 401 }));
  await expect(api.get('/api/a')).rejects.toMatchObject({ response: { status: 401 } });
  expect(getAuthStatus()).toBe('signedOut');
  expect(getAccessToken()).toBeNull();
  expect(await readRefreshToken()).toBeNull();
  expect(expired).toHaveBeenCalledTimes(1);
});

test.each([['brak sieci', 'offline' as const], ['błąd serwera', { status: 503 }]])(
  '%s przy odświeżaniu nie wylogowuje',
  async (_name, reply) => {
    onProtected('GET /api/a');
    on(REFRESH, () => reply);
    await expect(api.get('/api/a')).rejects.toBeDefined();
    expect(getAuthStatus()).toBe('signedIn');
    expect(await readRefreshToken()).toBe('r1');
    expect(expired).not.toHaveBeenCalled();
    expect(Toast.show).toHaveBeenCalledTimes(1);
  },
);

test('401 po odświeżeniu nie zapętla ponowień', async () => {
  on('GET /api/a', () => ({ status: 401 }));
  on(REFRESH, () => newTokens);
  await expect(api.get('/api/a')).rejects.toBeDefined();
  expect(requestsTo('GET /api/a')).toHaveLength(2);
  expect(requestsTo(REFRESH)).toHaveLength(1);
});

test('złe hasło nie odświeża sesji, a zmiana hasła z wygasłym tokenem tak', async () => {
  on(REFRESH, () => newTokens);
  on('POST /api/auth/login', () => ({ status: 401 }));
  await expect(api.post('/api/auth/login')).rejects.toBeDefined();
  expect(requestsTo(REFRESH)).toHaveLength(0);
  onProtected('POST /api/auth/change-password');
  await expect(api.post('/api/auth/change-password')).resolves.toMatchObject({ status: 200 });
});

test('niepełna odpowiedź logowania nie zapisuje sesji', async () => {
  await clearSession();
  await expect(storeSession({ access_token: 'a' })).rejects.toThrow('poprawnych tokenów');
  expect(getAuthStatus()).toBe('signedOut');
  expect(await readRefreshToken()).toBeNull();
});

test('bez refresh tokenu nie pyta serwera', async () => {
  await clearSession();
  expect(await refreshSession()).toBe('expired');
  expect(requestsTo(REFRESH)).toHaveLength(0);
});

test('token ze starego klucza jest przenoszony', async () => {
  await clearSession();
  await SecureStore.setItemAsync('refreshToken', 'dawny');
  expect(await readRefreshToken()).toBe('dawny');
  expect(await SecureStore.getItemAsync('refresh_token')).toBe('dawny');
  expect(await SecureStore.getItemAsync('refreshToken')).toBeNull();
});

test('403 z kodem blokady ustawia ekran blokady, inne 403 nie', async () => {
  on('GET /api/a', () => ({ status: 403, data: { detail: { code: 'INNY', message: 'x' } } }));
  await expect(api.get('/api/a')).rejects.toBeDefined();
  expect(getAccountBlock()).toBeNull();
  on('GET /api/a', () => ({ status: 403, data: { detail: { code: 'ACCOUNT_NOT_VERIFIED', message: 'Zweryfikuj' } } }));
  await expect(api.get('/api/a')).rejects.toBeDefined();
  expect(getAccountBlock()).toEqual({ code: 'ACCOUNT_NOT_VERIFIED', message: 'Zweryfikuj' });
});
