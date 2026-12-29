import * as SecureStore from 'expo-secure-store';

/**
 * Próba logowania albo weryfikacji przez GorkaAPI, która wyszła do przeglądarki i jeszcze nie wróciła.
 * W telefonie, a nie w pamięci: Android może zamknąć aplikację, gdy ktoś loguje się w przeglądarce.
 * Sam `verifier` do niczego się nie przyda bez jednorazowego kodu z linku powrotnego.
 */
export type GorkaFlow = 'login' | 'verify';

type Attempt = { flow: GorkaFlow; verifier: string; startedAt: number };

const KEY = 'gorka_attempt';
// Tyle samo backend czeka na powrót ze strony logowania (STATE_TTL w auth/gorkaapi.py).
const MAX_AGE_MS = 10 * 60_000;

export async function saveGorkaAttempt(flow: GorkaFlow, verifier: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(KEY, JSON.stringify({ flow, verifier, startedAt: Date.now() } satisfies Attempt));
  } catch {
    // Zwykłe logowanie zadziała i bez tego. Przepadnie tylko to dokończone po powrocie do aplikacji.
  }
}

export async function forgetGorkaAttempt(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(KEY);
  } catch {
    // I tak przestanie działać po MAX_AGE_MS.
  }
}

/** `code_verifier` czekającej próby albo `null`. Każda próba jest do jednego użytku. */
export async function takeGorkaAttempt(flow: GorkaFlow): Promise<string | null> {
  try {
    const attempt = JSON.parse((await SecureStore.getItemAsync(KEY)) ?? 'null') as Attempt | null;
    if (attempt?.flow !== flow) return null;
    await forgetGorkaAttempt();
    return Date.now() - attempt.startedAt < MAX_AGE_MS ? attempt.verifier : null;
  } catch {
    return null;
  }
}
