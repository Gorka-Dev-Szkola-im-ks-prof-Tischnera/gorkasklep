import { GoogleSignin } from '@react-native-google-signin/google-signin';
import Toast from 'react-native-toast-message';

import { getAccountBlock } from '@/api/accountBlock';
import { api, clearSession, getAccessToken, getAuthStatus, setOnSessionExpired, storeSession } from '@/api/client';
import { readRefreshToken } from '@/api/refreshToken';
import { showSessionExpired, signOut } from '@/api/session';
import { getCurrentUser } from '@/api/user';
import { checkAccount } from '@/hooks/useAccountCheck';

import { deferred, type FakeRequest, type Reply, settle, startFakeServer } from '@/test/android/fakeServer';

jest.mock('@react-native-google-signin/google-signin', () => ({
  GoogleSignin: { signOut: jest.fn(async () => null) },
}));

const LOGOUT = '/api/auth/logout';
const ME = '/api/user/me';
const OLA = { access_token: 'ola-access', refresh_token: 'ola-refresh' };
const JAN = { access_token: 'jan-access', refresh_token: 'jan-refresh' };
const UNAUTHORIZED: Reply = { status: 401, data: { detail: 'Sesja wygasła' } };
const NO_PROFILE: Reply = { status: 403, data: { detail: { code: 'ACCOUNT_NOT_CREATED', message: 'Uzupełnij profil.' } } };

let requests: FakeRequest[];
/** Odpowiedzi według tokenu i ścieżki, np. "ola-access /api/user/me"; bez wpisu serwer odpowiada 200. */
let replies: Record<string, Reply | Promise<Reply>>;

const who = (request: FakeRequest) => String(request.headers.get('Authorization') ?? '').replace('Bearer ', '');
const sent = () => requests.map((request) => `${who(request)} ${request.path}`);
const toasts = () => jest.mocked(Toast.show).mock.calls.map(([options]) => options.text1);

const expectSignedInAsJan = async () => {
  expect(getAuthStatus()).toBe('signedIn');
  expect(getAccessToken()).toBe('jan-access');
  expect(await readRefreshToken()).toBe('jan-refresh');
};

beforeEach(async () => {
  await clearSession();
  jest.clearAllMocks();
  jest.spyOn(console, 'log').mockImplementation();
  replies = {};
  requests = startFakeServer(
    (request) => replies[`${who(request)} ${request.path}`] ?? { status: 200, data: { id: who(request) } },
  );
  setOnSessionExpired(showSessionExpired);
  await storeSession(OLA);
});
afterEach(() => jest.restoreAllMocks());

describe('wylogowanie', () => {
  test('zamyka sesję na serwerze, zapomina konto Google i czyści tokeny', async () => {
    await signOut();
    expect(sent()).toEqual([`ola-access ${LOGOUT}`]);
    expect(GoogleSignin.signOut).toHaveBeenCalledTimes(1);
    expect(getAuthStatus()).toBe('signedOut');
    expect(await readRefreshToken()).toBeNull();
    expect(toasts()).toEqual([]);
  });

  test.each<[string, Reply]>([
    ['bez sieci', 'offline'],
    ['przy błędzie serwera', { status: 500 }],
  ])('%s czyści telefon i mówi, że serwer nie potwierdził', async (_name, reply) => {
    replies[`ola-access ${LOGOUT}`] = reply;
    await signOut();
    expect(getAuthStatus()).toBe('signedOut');
    expect(toasts()).toEqual(['Wylogowano tylko w aplikacji']);
  });

  test('po zmianie hasła nie pyta serwera, bo sam zamknął sesję', async () => {
    await signOut({ alreadyRevoked: true });
    expect(requests).toHaveLength(0);
    expect(getAuthStatus()).toBe('signedOut');
  });

  test('drugie tapnięcie, gdy serwer jeszcze nie odpowiedział, to dalej jedno wylogowanie', async () => {
    const slow = deferred<Reply>();
    replies[`ola-access ${LOGOUT}`] = slow.promise;
    const signingOut = Promise.all([signOut(), signOut()]);
    await settle();
    expect(sent()).toEqual([`ola-access ${LOGOUT}`]);

    slow.resolve({ status: 200 });
    await signingOut;
    expect(getAuthStatus()).toBe('signedOut');
  });

  test('zapytanie wysłane w trakcie nie mówi wylogowującemu się, że sesja wygasła', async () => {
    const slow = deferred<Reply>();
    replies[`ola-access ${LOGOUT}`] = slow.promise;
    // Serwer zamknął już sesję, tylko jego odpowiedź jest jeszcze w drodze.
    replies['ola-access /api/chat/unread'] = UNAUTHORIZED;
    replies[' /api/auth/session_token'] = UNAUTHORIZED;
    const signingOut = signOut();
    await api.get('/api/chat/unread').catch(() => undefined);
    slow.resolve({ status: 200 });
    await signingOut;
    expect(getAuthStatus()).toBe('signedOut');
    expect(toasts()).toEqual([]);
  });

  test('zapytanie wysłane już po wylogowaniu nie odświeża sesji, której nie ma', async () => {
    await signOut();
    replies[' /api/user/devices'] = UNAUTHORIZED;
    await expect(api.get('/api/user/devices')).rejects.toMatchObject({ response: { status: 401 } });
    expect(toasts()).toEqual([]);
  });

  test('sesja, która wygasła bez wylogowania, dalej to mówi', async () => {
    replies[`ola-access ${ME}`] = UNAUTHORIZED;
    replies[' /api/auth/session_token'] = UNAUTHORIZED;
    await api.get(ME).catch(() => undefined);
    expect(getAuthStatus()).toBe('signedOut');
    expect(toasts()).toEqual(['Sesja wygasła']);
  });

  test.each<[string, Reply]>([
    ['potwierdzenie', { status: 200 }],
    ['401', UNAUTHORIZED],
    ['błąd', 'offline'],
  ])('spóźnione %s nie wylogowuje osoby, która zalogowała się w międzyczasie', async (_name, reply) => {
    const slow = deferred<Reply>();
    replies[`ola-access ${LOGOUT}`] = slow.promise;
    const signingOut = signOut();
    await settle();
    // Inne zapytanie Oli dostaje w tym czasie 401, więc aplikacja wylogowuje ją od razu.
    await clearSession();
    await storeSession(JAN);
    jest.mocked(GoogleSignin.signOut).mockClear();

    slow.resolve(reply);
    await signingOut;
    await expectSignedInAsJan();
    expect(toasts()).toEqual([]);
    // Jan mógł właśnie zalogować się przez Google.
    expect(GoogleSignin.signOut).not.toHaveBeenCalled();

    await signOut();
    expect(sent()).toContain(`jan-access ${LOGOUT}`);
    expect(getAuthStatus()).toBe('signedOut');
  });
});

describe('spóźnione sprawdzenie konta poprzedniej osoby', () => {
  /** Ola pyta o konto na wolnym serwerze, wylogowuje się, a loguje się Jan i jego konto też jest sprawdzane. */
  async function changePerson() {
    const slow = deferred<Reply>();
    replies[`ola-access ${ME}`] = slow.promise;
    const late = checkAccount({ force: true });
    await settle();
    await clearSession();
    await storeSession(JAN);
    const check = checkAccount({ force: true });
    await settle();
    return { slow, late, check };
  }

  test('nie zastępuje sprawdzenia nowej i nie blokuje jej ekranu', async () => {
    const { slow, late, check } = await changePerson();
    expect(sent()).toEqual([`ola-access ${ME}`, `jan-access ${ME}`]);
    expect(await check).toEqual({ status: 'ok' });
    expect(getCurrentUser().id).toBe('jan-access');

    slow.resolve(NO_PROFILE);
    expect(await late).toEqual({ status: 'skipped' });
    expect(getAccountBlock()).toBeNull();
  });

  test('nie zdejmuje blokady nowej osoby', async () => {
    replies[`jan-access ${ME}`] = NO_PROFILE;
    const { slow, late, check } = await changePerson();
    expect(await check).toMatchObject({ status: 'blocked' });

    slow.resolve({ status: 200, data: { id: 'ola' } });
    expect(await late).toEqual({ status: 'skipped' });
    expect(getAccountBlock()?.code).toBe('ACCOUNT_NOT_CREATED');
    expect(getCurrentUser().id).toBeNull();
  });

  test('zakończone nie przerywa trwającego: następne pytanie dołącza do tego samego', async () => {
    const janReply = deferred<Reply>();
    replies[`jan-access ${ME}`] = janReply.promise;
    const { slow } = await changePerson();
    slow.resolve(NO_PROFILE);
    await settle();
    void checkAccount({ force: true });
    await settle();
    expect(sent()).toEqual([`ola-access ${ME}`, `jan-access ${ME}`]);
    janReply.resolve({ status: 200, data: { id: 'jan' } });
    await settle();
  });
});

test('strona HTML z kodem 200 to brak połączenia, a nie udana odpowiedź', async () => {
  replies['ola-access /api/user/class'] = { status: 200, data: '\n<!DOCTYPE html><h1>Zaloguj się do sieci</h1>' };
  replies['ola-access /api/tekst'] = { status: 200, data: 'zwykły tekst' };
  const error = await api.get('/api/user/class').catch((e) => e);
  expect(error).toMatchObject({ isAxiosError: true, code: 'ERR_BAD_RESPONSE' });
  // `response` oznacza w aplikacji „serwer odpowiedział”, a tu odpowiedział ktoś inny.
  expect(error.response).toBeUndefined();
  await expect(api.get('/api/tekst')).resolves.toMatchObject({ data: 'zwykły tekst' });
});
