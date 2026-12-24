import { isAxiosError } from 'axios';

import { api } from './client';

/** Prosi o nowy kod potwierdzający adres e-mail założonego konta. */
export async function sendRegisterCode(email: string): Promise<void> {
  await api.post('/api/auth/register/new-otp', { email });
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
