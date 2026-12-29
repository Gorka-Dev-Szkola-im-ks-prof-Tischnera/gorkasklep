import { act, renderHook } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';

import { getAccountBlock, setAccountBlock } from '@/api/accountBlock';
import { clearSession, getAuthStatus, storeSession } from '@/api/client';
import { forgetGorkaAttempt, saveGorkaAttempt } from '@/auth/gorkaAttempt';
import { useGorkaAuth } from '@/hooks/GorkaLogin';
import { useGorkaVerify } from '@/hooks/GorkaVerify';

import { deferred, type FakeRequest, type Reply, startFakeServer } from '@/test/android/fakeServer';

jest.mock('@react-native-google-signin/google-signin', () => ({ GoogleSignin: {} }));
jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: jest.fn() }));
jest.mock('@/auth/pkce', () => {
  let last = 0;
  return { createPkcePair: async () => ({ verifier: `verifier-${(last += 1)}`, challenge: 'challenge' }) };
});
const mockLinking = { launchUrl: null as string | null, listeners: new Set<(event: { url: string }) => void>() };
jest.mock('expo-linking', () => ({
  createURL: (path: string) => `listingapp://${path}`,
  parse: (url: string) => ({ queryParams: Object.fromEntries(new URL(url).searchParams) }),
  getLinkingURL: () => mockLinking.launchUrl,
  clearInitialURL: () => {
    mockLinking.launchUrl = null;
  },
  addEventListener: (_type: string, listener: (event: { url: string }) => void) => {
    mockLinking.listeners.add(listener);
    return { remove: () => mockLinking.listeners.delete(listener) };
  },
}));

const TOKEN = '/api/auth/gorkaapi/token';
const LINK = 'listingapp://auth?code=kod-1';
const TOKENS = { access_token: 'access-1', refresh_token: 'refresh-1' };

let requests: FakeRequest[];
let replies: Record<string, Reply>;

const openBrowser = jest.mocked(WebBrowser.openAuthSessionAsync);
// Android zapamiętuje też link, który przyszedł do działającej aplikacji, a nie tylko ten, który ją uruchomił.
const openLink = (url: string) =>
  act(async () => {
    mockLinking.launchUrl = url;
    mockLinking.listeners.forEach((listener) => listener({ url }));
  });
const sent = (path: string) => requests.filter((request) => request.path === path).map((request) => request.body);

beforeEach(async () => {
  await clearSession();
  await forgetGorkaAttempt();
  jest.clearAllMocks();
  mockLinking.launchUrl = null;
  replies = { [TOKEN]: { status: 200, data: TOKENS } };
  requests = startFakeServer((request) => replies[request.path] ?? { status: 200, data: {} });
  // Android: powrót do aplikacji bez linku kończy czekanie, także gdy strona w przeglądarce dalej jest otwarta.
  openBrowser.mockResolvedValue({ type: 'dismiss' } as WebBrowser.WebBrowserResult);
  jest.spyOn(console, 'log').mockImplementation();
});
afterEach(() => jest.restoreAllMocks());

/** Tapnięcie w przycisk, wyjście do przeglądarki i powrót bez linku. */
async function signInAndLookBack() {
  const view = await renderHook(() => useGorkaAuth());
  await act(async () => void (await view.result.current.signIn()));
  return view;
}

describe('logowanie', () => {
  test('zwykły powrót z linkiem loguje raz, choć link dostają dwa miejsca', async () => {
    const browser = deferred<WebBrowser.WebBrowserAuthSessionResult>();
    openBrowser.mockReturnValue(browser.promise);
    const { result } = await renderHook(() => useGorkaAuth());
    await act(async () => void result.current.signIn());
    await openLink(LINK);
    await act(async () => browser.resolve({ type: 'success', url: LINK }));

    expect(sent(TOKEN)).toHaveLength(1);
    expect(getAuthStatus()).toBe('signedIn');
    expect(await SecureStore.getItemAsync('gorka_attempt')).toBeNull();
  });

  test('można zajrzeć do aplikacji i dokończyć w przeglądarce', async () => {
    const { result } = await signInAndLookBack();
    // Przycisk znów działa, bo tak samo wygląda zamknięcie okna.
    expect(result.current).toMatchObject({ isLoading: false, error: null, info: null });
    expect(getAuthStatus()).toBe('signedOut');

    await openLink(LINK);
    const { verifier } = JSON.parse(jest.mocked(SecureStore.setItemAsync).mock.calls[0][1]);
    expect(sent(TOKEN)).toEqual([expect.objectContaining({ code: 'kod-1', code_verifier: verifier })]);
    expect(getAuthStatus()).toBe('signedIn');
  });

  test('Android zamknął aplikację: link uruchamia ją i kończy logowanie', async () => {
    await saveGorkaAttempt('login', 'verifier-sprzed-zamkniecia');
    mockLinking.launchUrl = LINK;
    await renderHook(() => useGorkaAuth());

    expect(sent(TOKEN)).toEqual([
      expect.objectContaining({ code: 'kod-1', code_verifier: 'verifier-sprzed-zamkniecia' }),
    ]);
    expect(getAuthStatus()).toBe('signedIn');
  });

  test('spóźniony błąd też widać, a link działa tylko raz', async () => {
    const { result } = await signInAndLookBack();
    await openLink('listingapp://auth?error=account_banned');
    expect(result.current.error).toBe('Twoje konto zostało zablokowane.');

    await openLink(LINK);
    expect(requests).toHaveLength(0);
  });

  test('link z poprzedniej próby nie zużywa następnej', async () => {
    const first = await signInAndLookBack();
    await openLink('listingapp://auth?error=access_denied');
    expect(first.result.current.info).toBe('Anulowano logowanie przez GorkaAPI.');

    await act(async () => void (await first.result.current.signIn()));
    await first.unmount();
    const second = await renderHook(() => useGorkaAuth());
    expect(second.result.current).toMatchObject({ error: null, info: null });

    await openLink(LINK);
    expect(getAuthStatus()).toBe('signedIn');
  });

  test.each<[string, () => Promise<unknown>]>([
    ['bez rozpoczętej próby', () => renderHook(() => useGorkaAuth())],
    [
      'po próbie weryfikacji, a nie logowania,',
      async () => {
        await saveGorkaAttempt('verify', 'verifier-z-weryfikacji');
        await renderHook(() => useGorkaAuth());
      },
    ],
    [
      'po zalogowaniu się inaczej',
      async () => {
        const { unmount } = await signInAndLookBack();
        await storeSession(TOKENS);
        await unmount();
        await clearSession();
        await renderHook(() => useGorkaAuth());
      },
    ],
    [
      'po 10 minutach',
      async () => {
        await signInAndLookBack();
        jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 10 * 60_000);
      },
    ],
  ])('link %s niczego nie zmienia', async (_name, prepare) => {
    await prepare();
    await openLink(LINK);
    expect(requests).toHaveLength(0);
    expect(getAuthStatus()).toBe('signedOut');
  });

  test('inny link aplikacji nie zużywa próby', async () => {
    await signInAndLookBack();
    await openLink('listingapp://listing/42');
    expect(requests).toHaveLength(0);
    await openLink(LINK);
    expect(getAuthStatus()).toBe('signedIn');
  });

  test('bez działającego SecureStore zwykłe logowanie dalej działa', async () => {
    jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error('Keystore'));
    openBrowser.mockResolvedValue({ type: 'success', url: LINK });
    await signInAndLookBack();
    expect(getAuthStatus()).toBe('signedIn');
  });
});

describe('weryfikacja konta', () => {
  test('też można ją dokończyć po zajrzeniu do aplikacji', async () => {
    await storeSession(TOKENS);
    setAccountBlock({ code: 'ACCOUNT_NOT_VERIFIED', message: '' });
    replies['/api/auth/gorkaapi/verify'] = { status: 200, data: { url: 'https://gorkaapi.pl/x' } };
    replies['/api/auth/gorkaapi/verify/complete'] = { status: 200, data: { message: 'OK', state: 'verified' } };
    const onResumed = jest.fn();
    const { result } = await renderHook(() => useGorkaVerify(onResumed));
    await act(async () => void (await result.current.verify()));
    expect(getAccountBlock()).not.toBeNull();

    await openLink(LINK);
    expect(sent('/api/auth/gorkaapi/verify/complete')).toEqual([
      { code: 'kod-1', code_verifier: expect.stringMatching(/^verifier-/) },
    ]);
    expect(getAccountBlock()).toBeNull();
    expect(onResumed).toHaveBeenCalledTimes(1);
    // Kod z weryfikacji nie może posłużyć do logowania.
    expect(sent(TOKEN)).toHaveLength(0);
  });
});
