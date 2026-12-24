import { screen } from '@testing-library/react-native';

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
