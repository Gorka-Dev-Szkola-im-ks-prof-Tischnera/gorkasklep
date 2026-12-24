import { act, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import Toast from 'react-native-toast-message';

import { clearSession } from '@/api/client';

import { hasButton, openApp, shows, tap, type } from './helpers/authScreens';
import { type FakeRequest, type Reply, startFakeServer } from './helpers/fakeServer';

jest.mock('@react-native-google-signin/google-signin', () => ({ GoogleSignin: {}, statusCodes: {} }));

const EMAIL = 'ola@example.com';
const PASSWORD = 'dobre-haslo';

let requests: FakeRequest[];
/** Odpowiedzi serwera według ścieżki; bez wpisu odpowiada 200. */
let replies: Record<string, Reply | Promise<Reply>>;

const paths = () => requests.map((request) => request.path);
/** Sekunda po sekundzie: następny zegar odliczania powstaje dopiero po narysowaniu poprzedniego. */
const wait = async (seconds: number) => {
  for (let i = 0; i < seconds; i += 1) await act(() => jest.advanceTimersByTimeAsync(1_000));
};
const toast = (text1: string) => expect.objectContaining({ text1 });

beforeEach(async () => {
  await clearSession();
  jest.clearAllMocks();
  replies = {};
  requests = startFakeServer((request) => replies[request.path] ?? { status: 200, data: {} });
});

describe('logowanie przed potwierdzeniem adresu', () => {
  const signIn = async () => {
    await openApp('/login');
    await type('Email', EMAIL);
    await type('Hasło', PASSWORD);
    await tap('Zaloguj się');
  };

  test('prowadzi do ekranu kodu i wysyła nowy kod', async () => {
    replies['/api/auth/login'] = { status: 403, data: { detail: 'Wymagana weryfikacja emaila' } };
    await signIn();
    expect(shows('Wymagana weryfikacja emaila')).toBe(true);

    await tap('Wyślij nowy kod');
    expect(requests.at(-1)).toMatchObject({ path: '/api/auth/register/new-otp', body: { email: EMAIL } });
    expect(screen).toHavePathnameWithParams(`/register/otp?email=${encodeURIComponent(EMAIL)}`);
  });

  test('gdy kodu nie da się wysłać, zostaje na logowaniu i pozwala spróbować jeszcze raz', async () => {
    replies['/api/auth/login'] = { status: 403, data: { detail: 'Wymagana weryfikacja emaila' } };
    await signIn();
    replies['/api/auth/register/new-otp'] = 'offline';
    await tap('Wyślij nowy kod');

    expect(screen).toHavePathname('/login');
    expect(shows('Brak połączenia z serwerem. Spróbuj ponownie.')).toBe(true);
    expect(hasButton('Wyślij nowy kod')).toBe(true);
  });

  test.each<[string, Reply]>([
    ['zbanowane konto', { status: 403, data: { detail: 'Twoje konto zostało zbanowane' } }],
    ['złe hasło', { status: 401, data: { detail: 'Niepoprawny login lub hasło' } }],
    ['brak sieci', 'offline'],
  ])('%s nie proponuje kodu', async (_name, reply) => {
    replies['/api/auth/login'] = reply;
    await signIn();
    expect(hasButton('Wyślij nowy kod')).toBe(false);
    expect(paths()).toEqual(['/api/auth/login']);
  });
});

describe.each([
  ['rejestracji', '/register/otp', '/api/auth/register/new-otp'],
  ['resetu hasła', '/login/verify-otp', '/api/auth/reset-password'],
])('ponowne wysłanie kodu %s', (_name, url, path) => {
  const open = () => openApp(`${url}?email=${EMAIL}`);

  test('działa po minucie, bo wcześniej serwer nie wysłałby maila', async () => {
    await open();
    expect(shows('Wyślij kod ponownie za 60 s')).toBe(true);
    await wait(59);
    await tap('Wyślij kod ponownie za 1 s');
    expect(requests).toHaveLength(0);

    await wait(1);
    await tap('Wyślij kod ponownie');
    expect(requests).toMatchObject([{ path, body: { email: EMAIL } }]);
    expect(Toast.show).toHaveBeenCalledWith(toast('Poprosiliśmy o nowy kod'));
    // I odliczanie od nowa.
    expect(shows('Wyślij kod ponownie za 60 s')).toBe(true);
  });

  test('czas spędzony w poczcie też się liczy', async () => {
    await open();
    // W tle zegary JS stoją, a czas płynie.
    jest.setSystemTime(Date.now() + 5 * 60_000);
    await wait(1);
    expect(hasButton('Wyślij kod ponownie')).toBe(true);
  });

  test('bez połączenia mówi o tym i pozwala od razu spróbować jeszcze raz', async () => {
    replies[path] = 'offline';
    await open();
    await wait(60);
    await tap('Wyślij kod ponownie');

    expect(Toast.show).toHaveBeenCalledWith(toast('Nie udało się wysłać kodu'));
    expect(hasButton('Wyślij kod ponownie')).toBe(true);
  });
});

describe('rejestracja', () => {
  const register = async (email = EMAIL, password = PASSWORD) => {
    await type('Email', email);
    await type('Hasło', password);
    await type('Powtórz hasło', password);
    await tap('Zarejestruj się');
  };

  test('po cofnięciu się z ekranu kodu można do niego wrócić', async () => {
    await openApp('/register');
    await register();
    expect(screen).toHavePathname('/register/otp');

    await act(async () => router.back());
    expect(shows(new RegExp(`Wysłaliśmy kod na adres ${EMAIL}`))).toBe(true);
    await tap('Wpisz kod');
    expect(screen).toHavePathnameWithParams(`/register/otp?email=${encodeURIComponent(EMAIL)}`);
    expect(paths()).toEqual(['/api/auth/register']);
  });

  test('po cofnięciu się można poprawić adres', async () => {
    await openApp('/register');
    await register('ola@exmaple.com');
    await act(async () => router.back());
    await tap('Użyj innego adresu');

    // Puste pola naprawdę są puste, a nie tylko tak wyglądają.
    await tap('Zarejestruj się');
    expect(shows('Podaj email')).toBe(true);

    await register();
    expect(requests.map((request) => request.body.email)).toEqual(['ola@exmaple.com', EMAIL]);
    expect(screen).toHavePathnameWithParams(`/register/otp?email=${encodeURIComponent(EMAIL)}`);
  });
});
