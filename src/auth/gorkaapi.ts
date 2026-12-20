import { isAxiosError } from 'axios';
import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { API_URL, api } from '@/api/client';
import { deviceInfo } from '@/api/session';

/**
 * Logowanie przez GorkaAPI (szkolne OpenID Connect). Całą wymianę z gorkaapi.pl robi nasz backend:
 * aplikacja otwiera przeglądarkę na /api/auth/gorkaapi/login, odbiera deep link z jednorazowym `code`
 * i wymienia go (z `code_verifier` PKCE) na nasze tokeny sesji. W aplikacji nie ma danych
 * klienta OAuth GorkaAPI (id ani sekretu) i nigdy nie wołamy gorkaapi.pl bezpośrednio.
 */

export type Tokens = {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
};

/** Kody z deep linku (`?error=...`) plus `invalid_code`, gdy backend odrzuci kod (400). */
export type GorkaErrorCode =
  | 'access_denied'
  | 'account_banned'
  | 'email_not_verified'
  | 'invalid_code'
  | 'gorkaapi_error';

const MESSAGES: Record<GorkaErrorCode, string> = {
  access_denied: 'Anulowano logowanie przez GorkaAPI.',
  account_banned: 'Twoje konto zostało zablokowane.',
  email_not_verified: 'Twoje konto GorkaAPI nie ma potwierdzonego adresu email.',
  invalid_code: 'Logowanie nie powiodło się, spróbuj ponownie.',
  gorkaapi_error: 'Nie udało się zalogować przez GorkaAPI. Spróbuj ponownie.',
};

export class GorkaLoginError extends Error {
  readonly code: GorkaErrorCode;

  constructor(code: GorkaErrorCode) {
    super(MESSAGES[code]);
    this.name = 'GorkaLoginError';
    this.code = code;
  }

  /** `access_denied` to świadome „Anuluj” na ekranie zgody: informacja, nie błąd. */
  get isInfo() {
    return this.code === 'access_denied';
  }
}

function toGorkaErrorCode(value: string): GorkaErrorCode {
  return value === 'access_denied' || value === 'account_banned' || value === 'email_not_verified'
    ? value
    : 'gorkaapi_error';
}

/** Ścieżka deep linku powrotu: `listingapp://auth` w dev/production buildzie. */
export const GORKA_REDIRECT_PATH = 'auth';

export function gorkaRedirectUrl() {
  return Linking.createURL(GORKA_REDIRECT_PATH);
}

const BASE64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function bytesToBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    out += BASE64_CHARS[b0 >> 2];
    out += BASE64_CHARS[((b0 & 0x03) << 4) | ((b1 ?? 0) >> 4)];
    out += b1 === undefined ? '=' : BASE64_CHARS[((b1 & 0x0f) << 2) | ((b2 ?? 0) >> 6)];
    out += b2 === undefined ? '=' : BASE64_CHARS[b2 & 0x3f];
  }
  return out;
}

function toBase64Url(base64: string): string {
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** PKCE: losowy `code_verifier` (32 bajty → 43 znaki base64url) i `code_challenge` (S256). */
async function createPkce() {
  const verifier = toBase64Url(bytesToBase64(await Crypto.getRandomBytesAsync(32)));
  const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, {
    encoding: Crypto.CryptoEncoding.BASE64,
  });
  return { verifier, challenge: toBase64Url(digest) };
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function isTokens(data: unknown): data is Tokens {
  const { access_token, refresh_token } = (data ?? {}) as Partial<Tokens>;
  return typeof access_token === 'string' && typeof refresh_token === 'string';
}

/**
 * Pełne logowanie przez GorkaAPI. Zwraca tokeny albo `null`, gdy użytkownik zamknął okno przeglądarki.
 * Rzuca `GorkaLoginError` z kodem z tabeli błędów. Tokenów nie zapisuje: robi to wywołujący
 * przez `storeSession()`.
 */
export async function loginWithGorka(): Promise<Tokens | null> {
  if (!API_URL) throw new Error('Brak adresu API (EXPO_PUBLIC_API_URL).');

  // Nowy verifier przy każdej próbie; żyje tylko w tej funkcji.
  const { verifier, challenge } = await createPkce();
  const redirect = gorkaRedirectUrl();
  if (__DEV__) console.log('GorkaAPI app_redirect (musi być w GORKA_APP_REDIRECTS backendu):', redirect);

  const loginUrl =
    `${API_URL}/api/auth/gorkaapi/login` +
    `?app_redirect=${encodeURIComponent(redirect)}&code_challenge=${challenge}`;

  const result = await WebBrowser.openAuthSessionAsync(loginUrl, redirect);
  // `cancel` / `dismiss`: użytkownik zamknął okno. Wracamy bez komunikatu.
  if (result.type !== 'success') return null;

  const params = Linking.parse(result.url).queryParams ?? {};
  const error = firstParam(params.error);
  if (error) throw new GorkaLoginError(toGorkaErrorCode(error));

  const code = firstParam(params.code);
  if (!code) throw new GorkaLoginError('gorkaapi_error');

  try {
    // Kod jest jednorazowy i ważny 2 minuty: wymieniamy go od razu.
    const response = await api.post('/api/auth/gorkaapi/token', {
      code,
      code_verifier: verifier,
      ...deviceInfo(),
    });
    if (!isTokens(response.data)) throw new GorkaLoginError('gorkaapi_error');
    return response.data;
  } catch (err) {
    if (err instanceof GorkaLoginError) throw err;
    if (isAxiosError(err) && err.response?.status === 400) throw new GorkaLoginError('invalid_code');
    throw err;
  }
}
