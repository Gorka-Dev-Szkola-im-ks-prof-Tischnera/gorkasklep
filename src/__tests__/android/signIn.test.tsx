import { act, screen } from '@testing-library/react-native';
import { type Href, router } from 'expo-router';
import { Alert } from 'react-native';
import Toast from 'react-native-toast-message';

import { clearSession, getAccessToken, getAuthStatus, storeSession } from '@/api/client';
import { readRefreshToken } from '@/api/refreshToken';

import { acceptTerms, doubleTap, openApp, shows, tap, type } from '@/test/android/authScreens';
import { deferred, type FakeRequest, type Reply, startFakeServer } from '@/test/android/fakeServer';

// Jak biblioteka na Androidzie: raz wybrane konto bierze potem po cichu, aż do signOut().
const mockGoogle = { remembered: '', picked: '', signIn: jest.fn() };
jest.mock('@react-native-google-signin/google-signin', () => ({
  statusCodes: { SIGN_IN_CANCELLED: '12501', IN_PROGRESS: 'ASYNC_OP_IN_PROGRESS' },
  isErrorWithCode: (error: unknown) => error instanceof Error && 'code' in error,
  isSuccessResponse: (response: { type: string }) => response.type === 'success',
  GoogleSignin: {
    configure: () => undefined,
    hasPlayServices: async () => true,
    signIn: () => mockGoogle.signIn(),
    signOut: async () => {
      mockGoogle.remembered = '';
      return null;
    },
  },
}));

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
const alertTitle = () => jest.mocked(Alert.alert).mock.lastCall?.[0];
const pressInAlert = (text: string) =>
  act(async () => jest.mocked(Alert.alert).mock.lastCall?.[2]?.find((option) => option.text === text)?.onPress?.());

beforeEach(async () => {
  await clearSession();
  jest.clearAllMocks();
  replies = {};
  requests = startFakeServer((request) => replies[request.path] ?? { status: 200, data: {} });
  jest.spyOn(Alert, 'alert').mockImplementation();
  mockGoogle.remembered = '';
  mockGoogle.signIn.mockImplementation(async () => {
    mockGoogle.remembered ||= mockGoogle.picked;
    return { type: 'success', data: { idToken: mockGoogle.remembered } };
  });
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
    expect(shows('Wyślij nowy kod')).toBe(true);
  });

  test.each<[string, Reply]>([
    ['zbanowane konto', { status: 403, data: { detail: 'Twoje konto zostało zbanowane' } }],
    ['złe hasło', { status: 401, data: { detail: 'Niepoprawny login lub hasło' } }],
    ['brak sieci', 'offline'],
  ])('%s nie proponuje kodu', async (_name, reply) => {
    replies['/api/auth/login'] = reply;
    await signIn();
    expect(shows('Wyślij nowy kod')).toBe(false);
    expect(paths()).toEqual(['/api/auth/login']);
  });
});

describe.each([
  ['rejestracji', '/register/otp', '/api/auth/register/new-otp'],
  ['resetu hasła', '/login/verify-otp', '/api/auth/reset-password'],
])('ponowne wysłanie kodu %s', (_name, url, path) => {
  const open = () => openApp(`${url}?email=${EMAIL}` as Href);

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

  test('dwa szybkie tapnięcia to jedna prośba', async () => {
    await open();
    await wait(60);
    await doubleTap('Wyślij kod ponownie');
    expect(paths()).toEqual([path]);
  });

  test('czas spędzony w poczcie też się liczy', async () => {
    await open();
    // W tle zegary JS stoją, a czas płynie.
    jest.setSystemTime(Date.now() + 5 * 60_000);
    await wait(1);
    expect(shows('Wyślij kod ponownie')).toBe(true);
  });

  test('cofnięcie zegara telefonu nie blokuje przycisku na godziny', async () => {
    await open();
    jest.setSystemTime(Date.now() - 3 * 60 * 60_000);
    await wait(1);
    expect(shows('Wyślij kod ponownie za 60 s')).toBe(true);
    await wait(60);
    expect(shows('Wyślij kod ponownie')).toBe(true);
  });

  test('po pierwszym ponowieniu uprzedza o limicie, bo ponad nim serwer po cichu nic nie wysyła', async () => {
    await open();
    await wait(60);
    expect(shows(/najwyżej 5 kodów/)).toBe(false);
    await tap('Wyślij kod ponownie');
    expect(shows(/najwyżej 5 kodów/)).toBe(true);
  });

  test('bez połączenia mówi o tym i pozwala od razu spróbować jeszcze raz', async () => {
    replies[path] = 'offline';
    await open();
    await wait(60);
    await tap('Wyślij kod ponownie');

    expect(Toast.show).toHaveBeenCalledWith(toast('Nie udało się wysłać kodu'));
    expect(shows('Wyślij kod ponownie')).toBe(true);
  });
});

describe('rejestracja', () => {
  const register = async (email = EMAIL, password = PASSWORD) => {
    await type('Email', email);
    await type('Hasło', password);
    await type('Powtórz hasło', password);
    await acceptTerms();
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

  test('gdy nowy kod się nie wysłał, zostaje formularz i można spróbować jeszcze raz', async () => {
    replies['/api/auth/register'] = { status: 409, data: { detail: 'Konto nie przeszło weryfikacji.' } };
    replies['/api/auth/register/new-otp'] = 'offline';
    await openApp('/register');
    await register();
    expect(screen).toHavePathname('/register');
    expect(shows('Brak połączenia z serwerem. Spróbuj ponownie.')).toBe(true);

    delete replies['/api/auth/register/new-otp'];
    await tap('Zarejestruj się');
    expect(screen).toHavePathname('/register/otp');
  });
});

describe('adres e-mail ze spacją na końcu', () => {
  test.each<[string, Href, string[], string]>([
    ['logowanie', '/login', ['Hasło'], 'Zaloguj się'],
    ['rejestracja', '/register', ['Hasło', 'Powtórz hasło'], 'Zarejestruj się'],
  ])('%s przyjmuje go i wysyła bez spacji', async (_name, url, passwordFields, label) => {
    await openApp(url);
    await type('Email', `${EMAIL} `);
    for (const field of passwordFields) await type(field, PASSWORD);
    if (url === '/register') await acceptTerms();
    await tap(label);
    expect(requests[0].body.email).toBe(EMAIL);
  });

  test('sam zły adres dalej jest zły', async () => {
    await openApp('/login');
    await type('Email', 'ola example.com');
    await type('Hasło', PASSWORD);
    await tap('Zaloguj się');
    expect(shows('Podaj poprawny adres email')).toBe(true);
    expect(requests).toHaveLength(0);
  });
});

describe('hasło, którego serwer nie przyjmie', () => {
  // 40 znaków, ale 80 bajtów: limit bcrypt to 72.
  const TOO_LONG = 'ż'.repeat(40);

  test('rejestracja mówi o tym przy polu i nic nie wysyła', async () => {
    await openApp('/register');
    await type('Email', EMAIL);
    await type('Hasło', TOO_LONG);
    await type('Powtórz hasło', TOO_LONG);
    await tap('Zarejestruj się');
    expect(shows(/Hasło jest za długie/)).toBe(true);
    expect(requests).toHaveLength(0);
  });

  test.each([
    ['krotkie', /Minimum 8 znaków/],
    [TOO_LONG, /Hasło jest za długie/],
  ])('reset przy „%s” nie każe sprawdzać kodu', async (password, message) => {
    await openApp(`/login/verify-otp?email=${EMAIL}`);
    await type('Kod weryfikacyjny', '123456');
    await type('Nowe hasło', password);
    await type('Powtórz nowe hasło', password);
    await tap('Zmień hasło');
    expect(Alert.alert).toHaveBeenCalledWith('Nieprawidłowe hasło', expect.stringMatching(message));
    expect(requests).toHaveLength(0);
  });
});

describe('logowanie przez Google', () => {
  const GOOGLE = 'Zaloguj się przez Google';
  const TOKENS: Reply = { status: 200, data: { access_token: 'access-1', refresh_token: 'refresh-1' } };
  const usedAccounts = () => requests.map((request) => request.body.id_token);

  beforeEach(() => {
    mockGoogle.picked = 'konto-1';
  });

  test('po odmowie serwera można wybrać inne konto', async () => {
    replies['/api/auth/google'] = { status: 409, data: { detail: 'Konto z tym adresem email już istnieje.' } };
    await openApp();
    await tap(GOOGLE);
    expect(shows('Konto z tym adresem email już istnieje.')).toBe(true);

    mockGoogle.picked = 'konto-2';
    replies['/api/auth/google'] = TOKENS;
    await tap(GOOGLE);
    expect(usedAccounts()).toEqual(['konto-1', 'konto-2']);
    expect(getAuthStatus()).toBe('signedIn');
  });

  test.each<[string, Reply]>([
    ['braku sieci', 'offline'],
    ['błędzie serwera', { status: 500, data: 'Internal Server Error' }],
  ])('po %s konto zostaje i nie trzeba go wybierać drugi raz', async (_name, reply) => {
    replies['/api/auth/google'] = reply;
    await openApp();
    await tap(GOOGLE);
    expect(mockGoogle.remembered).toBe('konto-1');
  });

  test('w trakcie nie da się zacząć drugiego logowania', async () => {
    const slow = deferred<Reply>();
    replies['/api/auth/google'] = slow.promise;
    await openApp();
    await tap(GOOGLE);
    await tap('Zaloguj się');
    await tap('Zarejestruj się');
    expect(screen).toHavePathname('/');

    // Po nieudanej próbie przyciski znów działają.
    await act(async () => slow.resolve('offline'));
    await tap('Zaloguj się');
    expect(screen).toHavePathname('/login');
  });

  test('spóźniona odpowiedź na logowanie hasłem nie przełącza na inne konto', async () => {
    const slow = deferred<Reply>();
    replies['/api/auth/login'] = slow.promise;
    replies['/api/auth/google'] = TOKENS;
    await openApp('/login');
    await type('Email', EMAIL);
    await type('Hasło', PASSWORD);
    await tap('Zaloguj się');

    await act(async () => router.back());
    await tap(GOOGLE);
    expect(getAccessToken()).toBe('access-1');

    await act(async () =>
      slow.resolve({ status: 200, data: { access_token: 'spozniony-access', refresh_token: 'spozniony-refresh' } }),
    );
    expect(getAccessToken()).toBe('access-1');
    expect(await readRefreshToken()).toBe('refresh-1');
    // Niepotrzebna sesja nie zostaje na liście „Twoje urządzenia”.
    expect(requests.at(-1)).toMatchObject({ method: 'DELETE', path: '/api/auth/logout' });
    expect(requests.at(-1)?.headers.get('Authorization')).toBe('Bearer spozniony-access');
  });

  test('odpowiedź po wylogowaniu też już nie loguje', async () => {
    const slow = deferred<Reply>();
    replies['/api/auth/google'] = slow.promise;
    await openApp();
    await tap(GOOGLE);
    await clearSession();
    await act(async () => slow.resolve(TOKENS));
    expect(getAuthStatus()).toBe('signedOut');
  });

  test('brak internetu w oknie Google mówi po polsku, co zrobić', async () => {
    mockGoogle.signIn.mockRejectedValue(Object.assign(new Error('NETWORK_ERROR'), { code: '7' }));
    await openApp('/');
    await tap(GOOGLE);
    expect(shows('Brak połączenia z internetem. Spróbuj ponownie.')).toBe(true);
    expect(shows('NETWORK_ERROR')).toBe(false);
    expect(requests).toHaveLength(0);
  });
});

describe('kod z maila przyjęty przez serwer, ale bez odpowiedzi', () => {
  const REJECTED: Reply = { status: 400, data: { detail: 'Kod nieprawidłowy, wygasł lub został wykorzystany' } };
  const VERIFY = '/api/auth/verify-email';
  const RESET = '/api/auth/reset-password/verify';

  const confirm = async (code = '123456') => {
    await type('Kod weryfikacyjny', code);
    await tap('Potwierdź kod');
  };
  const reset = async () => {
    await type('Kod weryfikacyjny', '123456');
    await type('Nowe hasło', PASSWORD);
    await type('Powtórz nowe hasło', PASSWORD);
    await tap('Zmień hasło');
  };

  test.each<[string, Reply]>([
    ['brak sieci', 'offline'],
    ['błąd 502', { status: 502, data: '<h1>Bad Gateway</h1>' }],
  ])('rejestracja, %s: druga próba proponuje logowanie', async (_name, lost) => {
    await openApp(`/register/otp?email=${EMAIL}`);
    replies[VERIFY] = lost;
    await confirm();
    expect(alertTitle()).toBe('Błąd weryfikacji OTP');

    replies[VERIFY] = REJECTED;
    await confirm();
    expect(alertTitle()).toBe('Kod mógł już zadziałać');
    await pressInAlert('Zaloguj się');
    expect(screen).toHavePathname('/login');
  });

  test('strona HTML zamiast odpowiedzi nie potwierdza kodu', async () => {
    await openApp(`/register/otp?email=${EMAIL}`);
    replies[VERIFY] = { status: 200, data: '<!DOCTYPE html><h1>Zaloguj się do sieci</h1>' };
    await confirm();
    expect(Alert.alert).toHaveBeenLastCalledWith(
      'Błąd weryfikacji OTP',
      'Brak połączenia z serwerem. Spróbuj ponownie.',
    );
    expect(screen).toHavePathname('/register/otp');
  });

  test('zły kod to dalej zły kod, także inny niż ten bez odpowiedzi', async () => {
    await openApp(`/register/otp?email=${EMAIL}`);
    replies[VERIFY] = REJECTED;
    await confirm('000000');
    expect(alertTitle()).toBe('Błąd weryfikacji OTP');

    replies[VERIFY] = 'offline';
    await confirm('111111');
    replies[VERIFY] = REJECTED;
    await confirm('222222');
    expect(alertTitle()).toBe('Błąd weryfikacji OTP');
  });

  test('reset hasła: druga próba proponuje logowanie nowym hasłem', async () => {
    await openApp(`/login/verify-otp?email=${EMAIL}`);
    replies[RESET] = 'offline';
    await reset();
    expect(alertTitle()).toBe('Nie udało się zmienić hasła');

    replies[RESET] = REJECTED;
    await reset();
    expect(alertTitle()).toBe('Hasło mogło zostać już zmienione');
    await pressInAlert('Zaloguj się');
    expect(screen).toHavePathname('/login');
  });

  test('reset hasła z ustawień: jeśli się udał, wylogowuje, bo serwer zamknął wszystkie sesje', async () => {
    await storeSession({ access_token: 'access-1', refresh_token: 'refresh-1' });
    await openApp(`/login/verify-otp?email=${EMAIL}`);
    replies[RESET] = 'offline';
    await reset();
    expect(getAuthStatus()).toBe('signedIn');

    replies[RESET] = REJECTED;
    replies['/api/user/me'] = { status: 401 };
    replies['/api/auth/session_token'] = { status: 401 };
    await reset();
    expect(alertTitle()).toBe('Hasło mogło zostać już zmienione');
    expect(getAuthStatus()).toBe('signedOut');
  });
});

describe('dwa szybkie tapnięcia to jedno zapytanie', () => {
  beforeEach(() => {
    mockGoogle.picked = 'konto-1';
  });

  test.each<[string, Href, Record<string, string>, string]>([
    [
      'Zarejestruj się',
      '/register',
      { Email: EMAIL, Hasło: PASSWORD, 'Powtórz hasło': PASSWORD },
      '/api/auth/register',
    ],
    ['Potwierdź kod', `/register/otp?email=${EMAIL}`, { 'Kod weryfikacyjny': '123456' }, '/api/auth/verify-email'],
    ['Wyślij kod', '/login/send-otp', { 'Adres e-mail': EMAIL }, '/api/auth/reset-password'],
    [
      'Zmień hasło',
      `/login/verify-otp?email=${EMAIL}`,
      { 'Kod weryfikacyjny': '123456', 'Nowe hasło': PASSWORD, 'Powtórz nowe hasło': PASSWORD },
      '/api/auth/reset-password/verify',
    ],
    ['Zaloguj się przez Google', '/', {}, '/api/auth/google'],
  ])('%s', async (label, url, fields, path) => {
    await openApp(url);
    for (const [field, value] of Object.entries(fields)) await type(field, value);
    if (url === '/register') await acceptTerms();
    await doubleTap(label);
    expect(paths()).toEqual([path]);
  });
});
