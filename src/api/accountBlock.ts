import { isAxiosError } from 'axios';

/**
 * Kody 403, które blokują korzystanie z aplikacji i mają własny ekran (guard w src/app/_layout.tsx).
 * Nowy kod: dopisz go tutaj, dodaj ekran i `Stack.Protected` w root layoucie.
 */
export const BLOCKING_CODES = ['ACCOUNT_NOT_CREATED', 'ACCOUNT_NOT_VERIFIED'] as const;

export type BlockingCode = (typeof BLOCKING_CODES)[number];

export type AccountBlock = { code: BlockingCode; message: string };

/** Szczegóły błędu z backendu w postaci `{ detail: { code, message } }`. */
export function getErrorDetail(error: unknown): { code?: string; message?: string } | undefined {
  if (!isAxiosError<{ detail?: unknown }>(error)) return undefined;
  const detail = error.response?.data?.detail;
  if (!detail || typeof detail !== 'object') return undefined;
  const { code, message } = detail as { code?: unknown; message?: unknown };
  return {
    code: typeof code === 'string' ? code : undefined,
    message: typeof message === 'string' ? message : undefined,
  };
}

function isBlockingCode(code: string | undefined): code is BlockingCode {
  return (BLOCKING_CODES as readonly string[]).includes(code ?? '');
}

/** Zwraca blokadę konta, jeśli błąd to 403 z jednym z kodów z BLOCKING_CODES. */
export function parseAccountBlock(error: unknown): AccountBlock | null {
  if (!isAxiosError(error) || error.response?.status !== 403) return null;
  const detail = getErrorDetail(error);
  if (!isBlockingCode(detail?.code)) return null;
  return { code: detail.code, message: detail.message ?? '' };
}

// ---- Stan blokady (obserwowany przez src/app/_layout.tsx) ----

let accountBlock: AccountBlock | null = null;
const listeners = new Set<() => void>();

export function getAccountBlock(): AccountBlock | null {
  return accountBlock;
}

export function subscribeAccountBlock(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setAccountBlock(block: AccountBlock | null) {
  if (accountBlock?.code === block?.code && accountBlock?.message === block?.message) return;
  accountBlock = block;
  listeners.forEach((listener) => listener());
}
