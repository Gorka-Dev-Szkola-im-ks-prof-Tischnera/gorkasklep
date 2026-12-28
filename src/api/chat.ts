import { isAxiosError } from 'axios';

import { translate } from '@/i18n';
import { getErrorDetail } from './accountBlock';
import { api, getErrorMessage } from './client';

// ---- Czat: typy i zapytania REST. Stan rozmów trzyma chatStore.ts. ----

export const MESSAGE_MAX = 2000;
export const CONVERSATIONS_PAGE_SIZE = 20;
/** Najwięcej, ile backend zwraca na jednej stronie. */
export const CHAT_MAX_PAGE_SIZE = 100;

/** `url` wymaga tokenu, więc zdjęcia pokazuje tylko `ChatPhoto`. */
export type MessageImage = { url: string; width: number; height: number };

export type Message = {
  /** Rośnie; po nim sortujemy. */
  id: number;
  conversation_id: string;
  client_id: string | null;
  /** Puste, gdy wiadomość to samo zdjęcie. */
  body: string;
  image: MessageImage | null;
  is_mine: boolean;
  /** UTC bez strefy; parsuj przez `parseServerDate()`. */
  created_at: string;
};

export type ChatListing = {
  /** `null`, gdy ogłoszenie jest niedostępne. */
  id: string | null;
  name: string;
  price: number | null;
  main_image: string | null;
  is_available: boolean;
};

export type ChatUser = { id: string; username: string | null; avatar_url: string | null };

export type Conversation = {
  id: string;
  created_at: string;
  role: 'buyer' | 'seller';
  can_send: boolean;
  blocked_by_me: boolean;
  listing: ChatListing;
  other_user: ChatUser;
  unread_count: number;
  my_last_read_id: number;
  /** Moja wiadomość jest przeczytana, gdy jej id <= tej wartości. */
  other_last_read_id: number;
  last_message: Message;
};

export type ConversationPage = { items: Conversation[]; next_offset: number | null };
/** `items` zawsze od najstarszej do najnowszej. */
export type MessagePage = { items: Message[]; has_more: boolean };

const conversationPath = (id: string) => `/api/chat/${encodeURIComponent(id)}`;

export async function fetchConversations(params: {
  limit?: number;
  offset?: number;
  listing_id?: string;
}): Promise<ConversationPage> {
  const { data } = await api.get<ConversationPage>('/api/chat', { params });
  return data;
}

export async function fetchConversation(id: string): Promise<Conversation> {
  const { data } = await api.get<Conversation>(conversationPath(id));
  return data;
}

export async function fetchUnreadCount(): Promise<number> {
  const { data } = await api.get<{ unread_count: number }>('/api/chat/unread');
  return data.unread_count;
}

/** Bez `before`/`after` najnowsza strona. */
export async function fetchMessages(
  conversationId: string,
  params: { limit?: number; before?: number; after?: number } = {},
): Promise<MessagePage> {
  const { data } = await api.get<MessagePage>(`${conversationPath(conversationId)}/messages`, { params });
  return data;
}

type NewMessage = { body: string; client_id: string };

export async function postMessage(conversationId: string, message: NewMessage): Promise<Message> {
  const { data } = await api.post<Message>(`${conversationPath(conversationId)}/messages`, message);
  return data;
}

/** Pierwsza wiadomość do autora ogłoszenia; istniejąca rozmowa zostaje użyta ponownie. */
export async function postFirstMessage(listingId: string, message: NewMessage): Promise<Message> {
  const { data } = await api.post<Message>('/api/chat', { listing_id: listingId, ...message });
  return data;
}

type NewImage = NewMessage & { uri: string };

// Zdjęcie idzie dłużej niż domyślne 15 s.
const IMAGE_TIMEOUT_MS = 60_000;

function imageForm({ uri, body, client_id }: NewImage): FormData {
  const form = new FormData();
  // Plik w stylu React Native; typ się nie zgadza z webowym Blob, stąd rzutowanie.
  form.append('image', { uri, name: 'photo.jpg', type: 'image/jpeg' } as unknown as Blob);
  form.append('client_id', client_id);
  if (body) form.append('body', body);
  return form;
}

/** `uri` to lokalny JPEG z `toUploadPhoto()`. */
export async function postImage(conversationId: string, image: NewImage): Promise<Message> {
  const { data } = await api.post<Message>(`${conversationPath(conversationId)}/messages/image`, imageForm(image), {
    timeout: IMAGE_TIMEOUT_MS,
  });
  return data;
}

export async function postFirstImage(listingId: string, image: NewImage): Promise<Message> {
  const form = imageForm(image);
  form.append('listing_id', listingId);
  const { data } = await api.post<Message>('/api/chat/image', form, { timeout: IMAGE_TIMEOUT_MS });
  return data;
}

export async function putRead(conversationId: string, messageId: number): Promise<void> {
  await api.put(`${conversationPath(conversationId)}/read`, { message_id: messageId });
}

/** Skleja wiadomości bez powtórzeń, od najstarszej do najnowszej. */
export function mergeMessages(current: Message[], incoming: Message[]): Message[] {
  const byId = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) byId.set(message.id, message);
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

/** Komunikat dla 429 z czasem oczekiwania z nagłówka `Retry-After` (sekundy), jeśli jest. */
export function withRetryAfter(error: unknown, message: string): string {
  if (!isAxiosError(error) || error.response?.status !== 429) return message;
  const seconds = Number(error.response.headers['retry-after']);
  if (!Number.isFinite(seconds) || seconds <= 0) return message;
  const wait =
    seconds < 90
      ? translate('time.seconds', { count: Math.ceil(seconds) })
      : translate('time.minutes', { count: Math.ceil(seconds / 60) });
  return translate('errors.waitIn', { message, wait });
}

export function getSendErrorMessage(error: unknown): string {
  // 422 z walidacji ma angielską listę, więc dajemy własny tekst. Błędy zdjęć mają kod i polski opis.
  if (isAxiosError(error) && error.response?.status === 422 && !getErrorDetail(error)?.code) {
    return translate('chat.length', { max: MESSAGE_MAX });
  }
  return withRetryAfter(error, getErrorMessage(error, translate('chat.sendFailed')));
}
