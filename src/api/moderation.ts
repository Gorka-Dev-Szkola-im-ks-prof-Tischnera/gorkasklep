import { isAxiosError } from 'axios';

import { getTranslate, translate, type PlainMessageKey } from '@/i18n';
import { serverMessage } from '@/i18n/serverMessage';
import { withRetryAfter } from './chat';
import { refreshConversationsWith } from './chatStore';
import { api, getErrorMessage } from './client';

// ---- Blokowanie (dotyczy tylko czatu, w obie strony) ----

export type BlockedUser = {
  id: string;
  username: string | null;
  avatar_url: string | null;
  /** UTC bez strefy; parsuj przez `parseServerDate()`. */
  blocked_at: string;
};

const blockListeners = new Set<(userId: string) => void>();

/** Powiadamia o każdej zmianie blokady, niezależnie od ekranu, na którym ją zmieniono. */
export function subscribeBlocks(listener: (userId: string) => void) {
  blockListeners.add(listener);
  return () => {
    blockListeners.delete(listener);
  };
}

const blockPath = (userId: string) => `/api/user/${encodeURIComponent(userId)}/block`;

/** Blokuje albo odblokowuje osobę i odświeża rozmowy z nią (WebSocket o tym nie informuje). */
export async function setBlocked(userId: string, blocked: boolean): Promise<void> {
  if (blocked) await api.put(blockPath(userId));
  else await api.delete(blockPath(userId));
  blockListeners.forEach((listener) => listener(userId));
  await refreshConversationsWith(userId);
}

export async function fetchBlockedUsers(): Promise<BlockedUser[]> {
  const { data } = await api.get<BlockedUser[]>('/api/user/blocked');
  return data;
}

// ---- Zgłoszenia ----

export const REPORT_DESCRIPTION_MAX = 1000;

export type ReportReason = 'spam' | 'scam' | 'harassment' | 'inappropriate' | 'other';

export const REPORT_REASONS: { value: ReportReason; labelKey: PlainMessageKey }[] = [
  { value: 'spam', labelKey: 'report.spam' },
  { value: 'scam', labelKey: 'report.scam' },
  { value: 'harassment', labelKey: 'report.harassment' },
  { value: 'inappropriate', labelKey: 'report.inappropriate' },
  { value: 'other', labelKey: 'report.other' },
];

export type ReportTarget = 'user' | 'listing' | 'conversation';

/** Zwraca komunikat z serwera do pokazania. */
export async function sendReport(
  target: { type: ReportTarget; id: string },
  reason: ReportReason,
  description: string,
): Promise<string> {
  const { data } = await api.post<{ id: string; message: string }>('/api/report', {
    [`${target.type}_id`]: target.id,
    reason,
    description: description.trim() || undefined,
  });
  return serverMessage(data.message, getTranslate());
}

export function getReportErrorMessage(error: unknown): string {
  // Lista błędów walidacji jest po angielsku.
  if (isAxiosError(error) && error.response?.status === 422) return translate('report.checkForm');
  return withRetryAfter(error, getErrorMessage(error, translate('report.failed')));
}
