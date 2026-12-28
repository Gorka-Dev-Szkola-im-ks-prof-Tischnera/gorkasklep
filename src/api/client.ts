import axios, { create, isAxiosError, type InternalAxiosRequestConfig } from 'axios';
import Toast from 'react-native-toast-message';
import { getTranslate, translate } from '@/i18n';
import { serverMessage } from '@/i18n/serverMessage';
import { getErrorDetail, parseAccountBlock, setAccountBlock } from './accountBlock';
import { clearRefreshToken, readRefreshToken, saveRefreshToken } from './refreshToken';

// Bez końcowego ukośnika: wszystkie ścieżki w aplikacji zaczynają się od "/api/...".
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/+$/, '');

export const api = create({
  baseURL: API_URL,
  timeout: 15_000,
});

// ---- Stan logowania (obserwowany przez src/hooks/useAuthBootstrap.tsx) ----

export type AuthStatus = 'unknown' | 'signedIn' | 'signedOut';

let authStatus: AuthStatus = 'unknown';
const listeners = new Set<() => void>();

export function getAuthStatus(): AuthStatus {
  return authStatus;
}

export function subscribeAuth(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setAuthStatus(status: AuthStatus) {
  if (authStatus === status) return;
  authStatus = status;
  listeners.forEach((listener) => listener());
}

// ---- Tokeny ----

let accessToken: string | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

// Access token żyje tylko w pamięci; refresh token jest w SecureStore (refreshToken.ts).
export function setAccessToken(token: string | null) {
  accessToken = token;
  if (token) api.defaults.headers.common.Authorization = `Bearer ${token}`;
  else delete api.defaults.headers.common.Authorization;
}

type TokenResponse = { access_token?: unknown; refresh_token?: unknown };

/** Zapisuje parę tokenów z odpowiedzi logowania/odświeżenia i oznacza użytkownika jako zalogowanego. */
export async function storeSession(data: TokenResponse) {
  const { access_token, refresh_token } = data;
  if (typeof access_token !== 'string' || !access_token.trim() ||
      typeof refresh_token !== 'string' || !refresh_token.trim()) {
    throw new Error(translate('errors.badTokens'));
  }
  await saveRefreshToken(refresh_token);
  setAccessToken(access_token);
  setAuthStatus('signedIn');
}

/** Czyści tokeny lokalnie (bez zapytania do serwera). */
export async function clearSession() {
  setAccessToken(null);
  await clearRefreshToken();
  setAccountBlock(null);
  setAuthStatus('signedOut');
}

export type RefreshResult = 'ok' | 'expired' | 'failed';

let refreshInProgress: Promise<RefreshResult> | undefined;

async function doRefresh(): Promise<RefreshResult> {
  const refreshToken = await readRefreshToken();
  if (!refreshToken) return 'expired';

  try {
    // Zwykły axios, nie `api`: to zapytanie nie może przejść przez interceptor 401.
    const response = await axios.post(`${API_URL}/api/auth/session_token`, '', {
      headers: { 'refresh-token': refreshToken },
      timeout: 15_000,
    });
    await storeSession(response.data);
    return 'ok';
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 401) {
      await clearSession();
      return 'expired';
    }
    // Brak sieci / błąd serwera: zostawiamy refresh token, żeby spróbować później.
    return 'failed';
  }
}

/**
 * Wymienia refresh token na nową parę tokenów. Równoległe wywołania dzielą jedno zapytanie,
 * bo backend rotuje refresh token i drugie użycie starego traktuje jako kradzież.
 */
export function refreshSession(): Promise<RefreshResult> {
  refreshInProgress ??= doRefresh().finally(() => {
    refreshInProgress = undefined;
  });
  return refreshInProgress;
}

// Wywoływane, gdy sesja wygaśnie w trakcie używania aplikacji (ustawia src/app/_layout.tsx).
let onSessionExpired: (() => void) | undefined;
export function setOnSessionExpired(handler: (() => void) | undefined) {
  onSessionExpired = handler;
}

/** `refreshSession()`, które przy niepowodzeniu pokazuje też komunikat (sesja wygasła albo brak połączenia). */
export async function refreshSessionOrExpire(): Promise<RefreshResult> {
  const result = await refreshSession();
  if (result === 'expired') onSessionExpired?.();
  else if (result === 'failed') {
    Toast.show({ type: 'error', text1: translate('errors.refreshFailed'), text2: translate('errors.checkConnection') });
  }
  return result;
}

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean };

// Endpointy /api/auth/*, które wymagają Bearera zalogowanego użytkownika. Pozostałe (logowanie,
// rejestracja, OTP, wymiana kodu) zwracają 401 za złe dane, a nie za wygasły token.
const AUTHENTICATED_AUTH_PATHS = [
  '/api/auth/logout',
  '/api/auth/gorkaapi/verify',
  '/api/auth/change-password',
  '/api/auth/linked-accounts',
  '/api/auth/google/link',
];

// Po 401 jednorazowo odświeżamy sesję i ponawiamy zapytanie.
api.interceptors.response.use(undefined, async (error) => {
  const config = isAxiosError(error) ? (error.config as RetriableConfig | undefined) : undefined;
  const url = config?.url ?? '';
  const isAuthEndpoint =
    url.startsWith('/api/auth/') && !AUTHENTICATED_AUTH_PATHS.some((path) => url.startsWith(path));

  if (!config || error.response?.status !== 401 || config._retried || isAuthEndpoint) {
    throw error;
  }

  config._retried = true;
  if ((await refreshSessionOrExpire()) !== 'ok') throw error;

  config.headers.Authorization = `Bearer ${accessToken}`;
  return api(config);
});

// 403 z kodem blokującym (np. ACCOUNT_NOT_CREATED) przełącza aplikację na odpowiedni ekran
// przez guard w src/app/_layout.tsx. Dotyczy każdego zapytania poza /api/auth/* (logowanie
// zwraca własne 403, np. „konto zbanowane”). Błąd i tak leci dalej do wywołującego.
api.interceptors.response.use(undefined, (error) => {
  const url = isAxiosError(error) ? error.config?.url : undefined;
  if (getAuthStatus() === 'signedIn' && !url?.startsWith('/api/auth/')) {
    const block = parseAccountBlock(error);
    if (block) setAccountBlock(block);
  }
  throw error;
});

/** Komunikat błędu do pokazania użytkownikowi, w jego języku (FastAPI zwraca `{ detail }` po polsku). */
export function getErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError<{ detail?: unknown; message?: unknown }>(error)) {
    if (!error.response) return translate('errors.offline');
    const { detail, message } = error.response.data ?? {};
    if (typeof detail === 'string' && detail.trim()) return serverMessage(detail, getTranslate());
    const detailMessage = getErrorDetail(error)?.message;
    if (detailMessage?.trim()) return serverMessage(detailMessage, getTranslate());
    if (typeof message === 'string' && message.trim()) return serverMessage(message, getTranslate());
    return translate('errors.http', { message: fallback, status: error.response.status });
  }
  return error instanceof Error ? error.message : fallback;
}

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
