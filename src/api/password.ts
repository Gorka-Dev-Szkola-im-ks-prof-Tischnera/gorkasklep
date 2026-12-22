import { isAxiosError } from 'axios';

import { getErrorDetail } from './accountBlock';
import { api, getErrorMessage } from './client';

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_BYTES = 72;

const INVALID_NEW_PASSWORD = `Hasło musi mieć min. ${MIN_PASSWORD_LENGTH} znaków i maks. ${MAX_PASSWORD_BYTES} bajty`;

/** Długość w bajtach UTF-8 (np. „ą” to 2 bajty). */
function utf8Length(value: string): number {
  let bytes = 0;
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0;
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
  }
  return bytes;
}

/** Zasady nowego hasła takie jak na serwerze. Zwraca komunikat błędu albo `null`. */
export function checkNewPassword(password: string): string | null {
  // Znaki, nie jednostki UTF-16: emoji liczy się raz, tak jak na serwerze.
  if (Array.from(password).length < MIN_PASSWORD_LENGTH) return `Minimum ${MIN_PASSWORD_LENGTH} znaków`;
  if (utf8Length(password) > MAX_PASSWORD_BYTES) {
    return `Hasło jest za długie (maks. ${MAX_PASSWORD_BYTES} bajty; polskie znaki liczą się podwójnie)`;
  }
  return null;
}

/** Zmienia hasło i wylogowuje pozostałe urządzenia. Bieżąca sesja i tokeny działają dalej. */
export async function changePassword(oldPassword: string, newPassword: string): Promise<void> {
  await api.post('/api/auth/change-password', { old_password: oldPassword, new_password: newPassword });
}

export type ChangePasswordError = {
  oldPassword?: string;
  newPassword?: string;
  /** Komunikat bez przypisanego pola. */
  general?: string;
  /** Konto założone przez Google/GorkaAPI: hasło można ustawić tylko przez reset. */
  passwordNotSet?: boolean;
};

function formatWait(seconds: number): string {
  return seconds < 60 ? `${seconds} s` : `${Math.ceil(seconds / 60)} min`;
}

/** Zamienia błąd z POST /api/auth/change-password na komunikaty przypisane do pól formularza. */
export function parseChangePasswordError(error: unknown): ChangePasswordError {
  const fallback = 'Nie udało się zmienić hasła';

  if (isAxiosError<{ detail?: unknown }>(error)) {
    const detail = error.response?.data?.detail;

    // Walidacja FastAPI: `detail` to tablica `{ loc: ["body", "<pole>"], msg }`.
    if (Array.isArray(detail)) {
      const fields = (detail as { loc?: unknown }[]).map((item) => (Array.isArray(item?.loc) ? item.loc[1] : undefined));
      const result: ChangePasswordError = {};
      if (fields.includes('old_password')) result.oldPassword = 'Podaj poprawne obecne hasło';
      if (fields.includes('new_password')) result.newPassword = INVALID_NEW_PASSWORD;
      if (!result.oldPassword && !result.newPassword) result.general = 'Sprawdź poprawność formularza.';
      return result;
    }

    switch (getErrorDetail(error)?.code) {
      case 'WRONG_PASSWORD':
        return { oldPassword: 'Obecne hasło jest niepoprawne' };
      case 'SAME_PASSWORD':
        return { newPassword: 'Nowe hasło musi być inne niż obecne' };
      case 'PASSWORD_NOT_SET':
        return { passwordNotSet: true };
      case 'TOO_MANY_ATTEMPTS': {
        const seconds = Number(error.response?.headers['retry-after']);
        const wait = seconds > 0 ? `za ${formatWait(Math.ceil(seconds))}` : 'później';
        return { general: `Zbyt wiele prób. Spróbuj ponownie ${wait}.` };
      }
    }
  }

  return { general: getErrorMessage(error, fallback) };
}
