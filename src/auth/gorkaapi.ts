import { isAxiosError } from 'axios';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { getErrorDetail } from '@/api/accountBlock';
import { API_URL, api } from '@/api/client';
import { deviceInfo } from '@/api/session';
import { createPkcePair } from './pkce';

/**
 * Logowanie i weryfikacja konta przez GorkaAPI (szkolne OpenID Connect). Całą wymianę z gorkaapi.pl
 * robi nasz backend: aplikacja otwiera przeglądarkę, odbiera deep link z jednorazowym `code`
 * i oddaje go backendowi razem z `code_verifier` PKCE. W aplikacji nie ma danych klienta OAuth
 * GorkaAPI (id ani sekretu) i nigdy nie wołamy gorkaapi.pl bezpośrednio.
 */

export type Tokens = {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
};

export type GorkaErrorCode =
  // z deep linku (`?error=...`)
  | 'access_denied'
  | 'account_banned'
  | 'email_not_verified'
  | 'gorkaapi_error'
  // z backendu
  | 'invalid_code' // 400: kod jednorazowy wygasł albo był już użyty
  | 'start_failed' // weryfikacja: 422 przy starcie (zły app_redirect / code_challenge)
  | 'GORKAAPI_ALREADY_USED' // weryfikacja: 409
  | 'GORKAAPI_OTHER_LINKED'; // weryfikacja: 409

type Flow = 'login' | 'verify';

const MESSAGES: Record<Flow, Partial<Record<GorkaErrorCode, string>>> = {
  login: {
    access_denied: 'Anulowano logowanie przez GorkaAPI.',
    account_banned: 'Twoje konto zostało zablokowane.',
    email_not_verified: 'Twoje konto GorkaAPI nie ma potwierdzonego adresu email.',
    invalid_code: 'Logowanie nie powiodło się, spróbuj ponownie.',
    gorkaapi_error: 'Nie udało się zalogować przez GorkaAPI. Spróbuj ponownie.',
  },
  verify: {
    access_denied: 'Anulowano weryfikację przez GorkaAPI.',
    invalid_code: 'Weryfikacja nie powiodła się, spróbuj ponownie.',
    start_failed: 'Nie udało się rozpocząć weryfikacji.',
    GORKAAPI_ALREADY_USED: 'To konto GorkaAPI jest już przypisane do innego konta.',
    GORKAAPI_OTHER_LINKED: 'Do tego konta jest już przypisane inne konto GorkaAPI.',
    gorkaapi_error: 'Nie udało się połączyć z GorkaAPI. Spróbuj ponownie.',
  },
};

export class GorkaError extends Error {
  readonly code: GorkaErrorCode;

  /** `message` z backendu ma pierwszeństwo przed domyślnym tekstem dla kodu. */
  constructor(code: GorkaErrorCode, flow: Flow, message?: string) {
    super(message || MESSAGES[flow][code] || MESSAGES[flow].gorkaapi_error);
    this.name = 'GorkaError';
    this.code = code;
  }

  /** `access_denied` to świadome „Anuluj” na ekranie zgody: informacja, nie błąd. */
  get isInfo() {
    return this.code === 'access_denied';
  }
}

/** Ścieżka deep linku powrotu: `listingapp://auth` w dev/production buildzie. */
export const GORKA_REDIRECT_PATH = 'auth';

export function gorkaRedirectUrl() {
  return Linking.createURL(GORKA_REDIRECT_PATH);
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Otwiera przeglądarkę i czeka na deep link. Zwraca `code` albo `null`, gdy użytkownik zamknął okno.
 * Błąd z deep linku rzuca jako GorkaError.
 */
async function authorizeInBrowser(url: string, redirect: string, flow: Flow): Promise<string | null> {
  const result = await WebBrowser.openAuthSessionAsync(url, redirect);
  // `cancel` / `dismiss`: użytkownik zamknął okno. Wracamy bez komunikatu.
  if (result.type !== 'success') return null;

  const params = Linking.parse(result.url).queryParams ?? {};
  const error = firstParam(params.error);
  if (error) {
    const known = flow === 'login' && (error === 'account_banned' || error === 'email_not_verified');
    throw new GorkaError(error === 'access_denied' || known ? error : 'gorkaapi_error', flow);
  }

  const code = firstParam(params.code);
  if (!code) throw new GorkaError('gorkaapi_error', flow);
  return code;
}

function logRedirect(redirect: string) {
  if (__DEV__) console.log('GorkaAPI app_redirect (musi być w GORKA_APP_REDIRECTS backendu):', redirect);
}

function isTokens(data: unknown): data is Tokens {
  const { access_token, refresh_token } = (data ?? {}) as Partial<Tokens>;
  return typeof access_token === 'string' && typeof refresh_token === 'string';
}

/**
 * Pełne logowanie przez GorkaAPI. Zwraca tokeny albo `null`, gdy użytkownik zamknął okno przeglądarki.
 * Rzuca `GorkaError`. Tokenów nie zapisuje: robi to wywołujący przez `storeSession()`.
 */
export async function loginWithGorka(): Promise<Tokens | null> {
  if (!API_URL) throw new Error('Brak adresu API (EXPO_PUBLIC_API_URL).');

  const { verifier, challenge } = await createPkcePair();
  const redirect = gorkaRedirectUrl();
  logRedirect(redirect);

  const loginUrl =
    `${API_URL}/api/auth/gorkaapi/login` +
    `?app_redirect=${encodeURIComponent(redirect)}&code_challenge=${challenge}`;

  const code = await authorizeInBrowser(loginUrl, redirect, 'login');
  if (!code) return null;

  try {
    // Kod jest jednorazowy i ważny 2 minuty: wymieniamy go od razu.
    const response = await api.post('/api/auth/gorkaapi/token', {
      code,
      code_verifier: verifier,
      ...deviceInfo(),
    });
    if (!isTokens(response.data)) throw new GorkaError('gorkaapi_error', 'login');
    return response.data;
  } catch (err) {
    if (err instanceof GorkaError) throw err;
    if (isAxiosError(err) && err.response?.status === 400) throw new GorkaError('invalid_code', 'login');
    throw err;
  }
}

export type GorkaVerifyState = 'verified' | 'uncreated_account' | 'admin';
export type GorkaVerifyResult = { message: string; state: GorkaVerifyState | string };

/**
 * Weryfikacja zalogowanego konta kontem GorkaAPI. Oba zapytania idą z Bearerem bieżącej sesji
 * (401 obsługuje interceptor w client.ts: odświeżenie albo wylogowanie). Nie zmienia sesji ani tokenów.
 * Zwraca `{ message, state }` albo `null`, gdy użytkownik zamknął okno. Rzuca `GorkaError`.
 */
export async function verifyWithGorka(): Promise<GorkaVerifyResult | null> {
  const { verifier, challenge } = await createPkcePair();
  const redirect = gorkaRedirectUrl();
  logRedirect(redirect);

  let authorizeUrl: string;
  try {
    const response = await api.post<{ url?: unknown }>('/api/auth/gorkaapi/verify', {
      app_redirect: redirect,
      code_challenge: challenge,
    });
    if (typeof response.data?.url !== 'string') throw new GorkaError('start_failed', 'verify');
    authorizeUrl = response.data.url;
  } catch (err) {
    if (err instanceof GorkaError) throw err;
    if (isAxiosError(err) && err.response?.status === 422) {
      // Błąd konfiguracji: redirect spoza GORKA_APP_REDIRECTS albo zły code_challenge.
      console.error('GorkaAPI verify 422 (sprawdź GORKA_APP_REDIRECTS):', redirect, err.response.data);
      throw new GorkaError('start_failed', 'verify');
    }
    throw err;
  }

  const code = await authorizeInBrowser(authorizeUrl, redirect, 'verify');
  if (!code) return null;

  try {
    const response = await api.post<GorkaVerifyResult>('/api/auth/gorkaapi/verify/complete', {
      code,
      code_verifier: verifier,
    });
    return {
      message: typeof response.data?.message === 'string' ? response.data.message : '',
      state: response.data?.state ?? '',
    };
  } catch (err) {
    if (isAxiosError(err) && err.response?.status === 400) throw new GorkaError('invalid_code', 'verify');
    if (isAxiosError(err) && err.response?.status === 409) {
      const detail = getErrorDetail(err);
      const code409 =
        detail?.code === 'GORKAAPI_ALREADY_USED' || detail?.code === 'GORKAAPI_OTHER_LINKED'
          ? detail.code
          : 'gorkaapi_error';
      throw new GorkaError(code409, 'verify', detail?.message);
    }
    throw err;
  }
}
