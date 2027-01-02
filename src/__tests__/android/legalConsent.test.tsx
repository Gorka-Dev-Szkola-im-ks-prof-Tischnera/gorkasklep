import { clearSession } from '@/api/client';
import { acceptTerms, openApp, shows, tap, type } from '@/test/android/authScreens';
import { startFakeServer } from '@/test/android/fakeServer';
import { openExternalLink, PRIVACY_URL, TERMS_URL } from '@/utils/externalLinks';

jest.mock('@react-native-google-signin/google-signin', () => ({ GoogleSignin: { configure: () => undefined } }));
jest.mock('@/utils/externalLinks', () => ({
  ...jest.requireActual('@/utils/externalLinks'),
  openExternalLink: jest.fn(),
}));

test('rejestracja prowadzi do regulaminu i polityki prywatności', async () => {
  await clearSession();
  await openApp('/register');
  await tap('Regulamin');
  expect(openExternalLink).toHaveBeenLastCalledWith(TERMS_URL);
  await tap('Polityka prywatności');
  expect(openExternalLink).toHaveBeenLastCalledWith(PRIVACY_URL);
});

test('bez zgody na regulamin nic nie wysyła', async () => {
  const requests = startFakeServer(() => ({ status: 200, data: {} }));
  await clearSession();
  await openApp('/register');
  await type('Email', 'ola@example.com');
  await type('Hasło', 'dobre-haslo');
  await type('Powtórz hasło', 'dobre-haslo');
  await tap('Zarejestruj się');
  expect(shows('Zaakceptuj regulamin, aby przejść dalej.')).toBe(true);
  expect(requests).toHaveLength(0);

  await acceptTerms();
  await tap('Zarejestruj się');
  expect(requests.map((request) => request.path)).toEqual(['/api/auth/register']);
});
