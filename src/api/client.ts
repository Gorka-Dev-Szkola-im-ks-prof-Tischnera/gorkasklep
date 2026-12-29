import axios, { AxiosError, create, isAxiosError, type InternalAxiosRequestConfig } from 'axios';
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

/**
 * `offline`: przy starcie na telefonie jest refresh token, ale serwer nie odpowiedział. Użytkownik jest
 * zalogowany, tylko nie ma jeszcze access tokenu, więc widzi `OfflineScreen` zamiast zakładek.
 */
export type AuthStatus = 'unknown' | 'offline' | 'signedIn' | 'signedOut';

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

/**
 * Dlaczego status to `offline` (od tego zależy tekst na `OfflineScreen`): `connecting` = pierwsze zapytanie trwa
 * dłużej niż splash, `noConnection` = serwer nie odpowiedział, `storage` = telefon nie potrafi odczytać tokenu.
 */
export type OfflineReason = 'connecting' | 'noConnection' | 'storage';

let offlineReason: OfflineReason = 'noConnection';

export function getOfflineReason(): OfflineReason {
  return offlineReason;
}

/** Ustawia `offline`, ale tylko przy starcie: spóźniona próba nie cofa zalogowania ani wylogowania. */
export function setOffline(reason: OfflineReason) {
  if (authStatus === 'signedIn' || authStatus === 'signedOut') return;
  if (authStatus === 'offline' && offlineReason === reason) return;
  offlineReason = reason;
  authStatus = 'offline';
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

// Rośnie przy każdym zalogowaniu i wylogowaniu. Odpowiedź na zapytanie wysłane wcześniej należy do
// poprzedniej sesji: nie może przywrócić jej po „Wyloguj się” ani ruszyć nowej.
let sessionVersion = 0;

export function getSessionVersion(): number {
  return sessionVersion;
}

/** Zapisuje parę tokenów z odpowiedzi logowania/odświeżenia i oznacza użytkownika jako zalogowanego. */
export async function storeSession(data: TokenResponse, version = sessionVersion + 1) {
  const { access_token, refresh_token } = data;
  if (typeof access_token !== 'string' || !access_token.trim() ||
      typeof refresh_token !== 'string' || !refresh_token.trim()) {
    throw new Error(translate('errors.badTokens'));
  }
  sessionVersion = version;
  try {
    await saveRefreshToken(refresh_token);
  } catch {
    // Serwer już wymienił token, więc rezygnacja oznaczałaby utratę sesji (refreshToken.ts trzyma go w pamięci).
    Toast.show({
      type: 'error',
      text1: translate('session.saveFailed'),
      text2: translate('session.saveFailedText'),
    });
  }
  // Wylogowanie w trakcie zapisu.
  if (version !== sessionVersion) return;
  setAccessToken(access_token);
  setAuthStatus('signedIn');
}

/** Zamyka na serwerze sesję, której aplikacja nie użyje. Bez tego wisiałaby 30 dni na liście „Twoje urządzenia”. */
function discardSession({ access_token }: TokenResponse) {
  if (typeof access_token !== 'string') return;
  // Zwykły axios, nie `api`: tam jest już token innej osoby.
  void axios
    .delete(`${API_URL}/api/auth/logout`, { headers: { Authorization: `Bearer ${access_token}` }, timeout: 15_000 })
    .catch(() => undefined);
}

/**
 * Logowanie: `request` zwraca tokeny albo `null`, gdy użytkownik zrezygnował. Kto w tym czasie zalogował się
 * inaczej, zostaje na swoim koncie, a spóźniona odpowiedź go nie zastępuje. Zwraca, czy ta próba zalogowała.
 */
export async function startSession(request: () => Promise<TokenResponse | null>): Promise<boolean> {
  const version = sessionVersion;
  const tokens = await request();
  if (!tokens) return false;
  if (version !== sessionVersion) {
    discardSession(tokens);
    return false;
  }
  await storeSession(tokens);
  return true;
}

/** Czyści tokeny lokalnie (bez zapytania do serwera). */
export async function clearSession() {
  sessionVersion += 1;
  setAccessToken(null);
  try {
    await clearRefreshToken();
  } catch {
    // Zapomniany token zalogowałby tę osobę z powrotem przy następnym starcie.
    Toast.show({
      type: 'error',
      text1: translate('session.deleteFailed'),
      text2: translate('session.deleteFailedText'),
    });
  }
  setAccountBlock(null);
  setAuthStatus('signedOut');
}

/**
 * `expired`: serwer odrzucił token albo go nie ma (użytkownik jest już wylogowany), `failed`: brak sieci
 * lub błąd serwera (token zostaje), `cancelled`: w międzyczasie ktoś się wylogował albo zalogował.
 */
export type RefreshResult = 'ok' | 'expired' | 'failed' | 'cancelled';

// Przerwanie zapytania nie cofa wymiany: serwer mógł już unieważnić stary token, a nowy przepada razem
// z odpowiedzią i trzeba się zalogować od nowa. Dlatego przy słabym zasięgu czekamy dłużej niż zwykle.
const REFRESH_TIMEOUT_MS = 60_000;

let refreshInProgress: Promise<RefreshResult> | undefined;

async function doRefresh(): Promise<RefreshResult> {
  const version = sessionVersion;
  try {
    const refreshToken = await readRefreshToken();
    if (version !== sessionVersion) return 'cancelled';
    if (!refreshToken) {
      await clearSession();
      return 'expired';
    }

    // Zwykły axios, nie `api`: to zapytanie nie może przejść przez interceptor 401.
    const response = await axios.post(`${API_URL}/api/auth/session_token`, '', {
      headers: { 'refresh-token': refreshToken },
      timeout: REFRESH_TIMEOUT_MS,
    });
    if (version !== sessionVersion) return 'cancelled';
    await storeSession(response.data, version);
    return version === sessionVersion ? 'ok' : 'cancelled';
  } catch (error) {
    if (version !== sessionVersion) return 'cancelled';
    if (isAxiosError(error) && error.response?.status === 401) {
      await clearSession();
      return 'expired';
    }
    // Brak sieci / błąd serwera / nieczytelny SecureStore: zostawiamy refresh token, żeby spróbować później.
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

type RetriableConfig = InternalAxiosRequestConfig & { _retried?: boolean; _sessionVersion?: number };

// Każde zapytanie pamięta, w której sesji wyszło. `synchronous`: numer zapisuje się w tej samej chwili co token.
api.interceptors.request.use(
  (config: RetriableConfig) => {
    config._sessionVersion = sessionVersion;
    return config;
  },
  undefined,
  { synchronous: true },
);

// Strona HTML z kodem 200 (np. od serwera pośredniczącego) to nie odpowiedź API. Bez tego np. kod z maila
// wyglądałby na przyjęty.
api.interceptors.response.use((response) => {
  if (typeof response.data === 'string' && response.data.trimStart().startsWith('<')) {
    throw new AxiosError('HTML zamiast odpowiedzi API', AxiosError.ERR_BAD_RESPONSE, response.config);
  }
  return response;
});

// Endpointy /api/auth/*, które wymagają Bearera zalogowanego użytkownika. Pozostałe (logowanie,
// rejestracja, OTP, wymiana kodu) zwracają 401 za złe dane, a nie za wygasły token.
const AUTHENTICATED_AUTH_PATHS = [
  '/api/auth/logout',
  '/api/auth/gorkaapi/verify',
  '/api/auth/change-password',
  '/api/auth/linked-accounts',
  '/api/auth/google/link',
];

// Po 401 jednorazowo odświeżamy sesję i ponawiamy zapytanie. Nie dotyczy to zapytań bez sesji i z poprzedniej:
// po wylogowaniu pokazałyby „Sesja wygasła”, a po zalogowaniu innej osoby wykonałyby się na jej koncie.
api.interceptors.response.use(undefined, async (error) => {
  const config = isAxiosError(error) ? (error.config as RetriableConfig | undefined) : undefined;
  const url = config?.url ?? '';
  const isAuthEndpoint =
    url.startsWith('/api/auth/') && !AUTHENTICATED_AUTH_PATHS.some((path) => url.startsWith(path));

  if (!config || error.response?.status !== 401 || config._retried || isAuthEndpoint ||
      config._sessionVersion !== sessionVersion || getAuthStatus() === 'signedOut') {
    throw error;
  }

  config._retried = true;
  // Gdy inne zapytanie już odświeżyło sesję, wystarczy powtórzyć. Każde zbędne odświeżenie to okazja, żeby
  // przy słabym zasięgu stracić sesję.
  const alreadyRefreshed = accessToken !== null && config.headers.Authorization !== `Bearer ${accessToken}`;
  if (!alreadyRefreshed && (await refreshSessionOrExpire()) !== 'ok') throw error;

  config.headers.Authorization = `Bearer ${accessToken}`;
  return api(config);
});

// 403 z kodem blokującym (np. ACCOUNT_NOT_CREATED) przełącza aplikację na odpowiedni ekran
// przez guard w src/app/_layout.tsx. Dotyczy każdego zapytania poza /api/auth/* (logowanie
// zwraca własne 403, np. „konto zbanowane”) i z poprzedniej sesji: tamta blokada nie dotyczy osoby, która
// zalogowała się potem. Błąd i tak leci dalej do wywołującego.
api.interceptors.response.use(undefined, (error) => {
  const config = isAxiosError(error) ? (error.config as RetriableConfig | undefined) : undefined;
  if (getAuthStatus() === 'signedIn' && config?._sessionVersion === sessionVersion &&
      !config.url?.startsWith('/api/auth/')) {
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
