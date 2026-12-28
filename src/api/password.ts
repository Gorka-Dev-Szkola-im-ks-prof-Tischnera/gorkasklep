import { isAxiosError } from 'axios';

import { translate } from '@/i18n';
import { getErrorDetail } from './accountBlock';
import { api, getErrorMessage } from './client';

export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_BYTES = 72;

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
  if (Array.from(password).length < MIN_PASSWORD_LENGTH) return translate('password.min', { min: MIN_PASSWORD_LENGTH });
  if (utf8Length(password) > MAX_PASSWORD_BYTES) {
    return translate('password.tooLong', { max: MAX_PASSWORD_BYTES });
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
  return seconds < 60 ? translate('time.seconds', { count: seconds }) : translate('time.minutes', { count: Math.ceil(seconds / 60) });
}

/** Zamienia błąd z POST /api/auth/change-password na komunikaty przypisane do pól formularza. */
export function parseChangePasswordError(error: unknown): ChangePasswordError {
  const fallback = translate('password.changeFailed');

  if (isAxiosError<{ detail?: unknown }>(error)) {
    const detail = error.response?.data?.detail;

    // Walidacja FastAPI: `detail` to tablica `{ loc: ["body", "<pole>"], msg }`.
    if (Array.isArray(detail)) {
      const fields = (detail as { loc?: unknown }[]).map((item) => (Array.isArray(item?.loc) ? item.loc[1] : undefined));
      const result: ChangePasswordError = {};
      if (fields.includes('old_password')) result.oldPassword = translate('password.enterCorrectOld');
      if (fields.includes('new_password')) result.newPassword = translate('password.invalidNew', { min: MIN_PASSWORD_LENGTH, max: MAX_PASSWORD_BYTES });
      if (!result.oldPassword && !result.newPassword) result.general = translate('errors.checkForm');
      return result;
    }

    switch (getErrorDetail(error)?.code) {
      case 'WRONG_PASSWORD':
        return { oldPassword: translate('password.wrongOld') };
      case 'SAME_PASSWORD':
        return { newPassword: translate('password.same') };
      case 'PASSWORD_NOT_SET':
        return { passwordNotSet: true };
      case 'TOO_MANY_ATTEMPTS': {
        const seconds = Number(error.response?.headers['retry-after']);
        return {
          general:
            seconds > 0
              ? translate('password.tooManyWait', { wait: formatWait(Math.ceil(seconds)) })
              : translate('password.tooMany'),
        };
      }
    }
  }

  return { general: getErrorMessage(error, fallback) };
}
