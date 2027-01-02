import { isAxiosError } from 'axios';

import { withCaptcha } from './captcha';
import { api } from './client';

/** Zakłada konto; serwer wysyła kod potwierdzający adres. */
export async function registerAccount(email: string, password: string): Promise<void> {
  await withCaptcha('register', (headers) => api.post('/api/auth/register', { email, password }, { headers }));
}

/** Prosi o nowy kod potwierdzający adres e-mail założonego konta. */
export async function sendRegisterCode(email: string): Promise<void> {
  await withCaptcha('register_code', (headers) => api.post('/api/auth/register/new-otp', { email }, { headers }));
}

/** Prosi o kod do ustawienia nowego hasła. Odpowiedź nie zdradza, czy konto istnieje. */
export async function sendResetCode(email: string): Promise<void> {
  await withCaptcha('reset_password', (headers) => api.post('/api/auth/reset-password', { email }, { headers }));
}

/**
 * Hasło było dobre, tylko adres e-mail nie jest jeszcze potwierdzony. Backend nie ma na to osobnego
 * kodu błędu, więc poznajemy to po treści.
 */
export function needsEmailCode(error: unknown): boolean {
  if (!isAxiosError<{ detail?: unknown }>(error) || error.response?.status !== 403) return false;
  const { detail } = error.response.data ?? {};
  return typeof detail === 'string' && /weryfikacja e-?mail/i.test(detail);
}

/** Serwer odrzucił kod, który przy poprzedniej próbie mógł już przyjąć: wtedy odpowiedź nie dotarła. */
export class CodeMaybeUsedError extends Error {}

// Ostatni kod wysłany bez odpowiedzi.
let unanswered: string | null = null;

async function submitCode(path: string, body: { email: string; code: string; new_password?: string }): Promise<void> {
  const attempt = `${path} ${body.email} ${body.code}`;
  try {
    await api.post(path, body);
    unanswered = null;
  } catch (error) {
    if (!isAxiosError(error)) throw error;
    const status = error.response?.status;
    // Każdy kod działa raz, więc jeśli serwer go przyjął, druga próba dostanie 400 „kod nieprawidłowy”.
    if (status === 400 && unanswered === attempt) throw new CodeMaybeUsedError();
    if (!status || status >= 500) unanswered = attempt;
    throw error;
  }
}

/** Potwierdza adres e-mail nowego konta. Rzuca też `CodeMaybeUsedError`. */
export function confirmEmail(email: string, code: string): Promise<void> {
  return submitCode('/api/auth/verify-email', { email, code });
}

/** Ustawia nowe hasło kodem z maila. Rzuca też `CodeMaybeUsedError`. */
export function setNewPassword(email: string, code: string, newPassword: string): Promise<void> {
  return submitCode('/api/auth/reset-password/verify', { email, code, new_password: newPassword });
}
