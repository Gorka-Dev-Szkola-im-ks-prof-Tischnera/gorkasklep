import { isAxiosError } from 'axios';
import * as Crypto from 'expo-crypto';
import { Image } from 'expo-image';

import { translate } from '@/i18n';
import type { UploadPhoto } from '@/utils/uploadImage';

import { getErrorDetail } from './accountBlock';
import {
  CHAT_MAX_PAGE_SIZE,
  CONVERSATIONS_PAGE_SIZE,
  fetchConversation,
  fetchConversations,
  fetchMessages,
  fetchUnreadCount,
  getSendErrorMessage,
  mergeMessages,
  postFirstImage,
  postFirstMessage,
  postImage,
  postMessage,
  putRead,
  type ChatListing,
  type ChatUser,
  type Conversation,
  type Message,
} from './chat';
import { ChatSocket } from './chatSocket';
import {
  API_URL,
  getAccessToken,
  getAuthStatus,
  getErrorMessage,
  refreshSessionOrExpire,
  subscribeAuth,
} from './client';

// ---- Wspólny stan czatu ----
//
// Jedno źródło dla listy rozmów, otwartej rozmowy i licznika na zakładce. Wiadomości przychodzą
// z kilku stron naraz (REST, odpowiedź na wysłanie, WebSocket), więc wszystkie przechodzą przez
// `ingest()`, który usuwa powtórzenia. Hooki: src/hooks/useChat.ts.

/** Wiadomość, której serwer jeszcze nie potwierdził. */
export type OutgoingMessage = {
  /** Stały przez cały czas życia wiadomości: ponowienie z tym samym id nie tworzy duplikatu. */
  clientId: string;
  body: string;
  photo: UploadPhoto | null;
  createdAt: number;
  status: 'sending' | 'failed';
  error: string | null;
};

export type Thread = {
  messages: Message[];
  outbox: OutgoingMessage[];
  /** Czy pierwsza strona jest już wczytana. */
  loaded: boolean;
  /** Błąd pierwszej strony. */
  error: string | null;
  hasOlder: boolean;
  loadingOlder: boolean;
  olderError: string | null;
};

/** Rozmowa, która powstanie dopiero z pierwszą wiadomością. */
export type ChatDraft = { listing: ChatListing; other_user: ChatUser };

type ChatState = {
  conversations: ReadonlyMap<string, Conversation>;
  /** Pozycje na liście rozmów; `null` = jeszcze niepobrana. */
  listIds: ReadonlySet<string> | null;
  listNextOffset: number | null;
  listError: string | null;
  listLoadingMore: boolean;
  listMoreError: string | null;
  /** Klucz to id rozmowy albo `draftKey(id ogłoszenia)`. */
  threads: ReadonlyMap<string, Thread>;
  drafts: ReadonlyMap<string, ChatDraft>;
  /** id ogłoszenia → rozmowa utworzona z ekranu nowej rozmowy. */
  started: ReadonlyMap<string, string>;
  unread: number;
};

const EMPTY_STATE: ChatState = {
  conversations: new Map(),
  listIds: null,
  listNextOffset: null,
  listError: null,
  listLoadingMore: false,
  listMoreError: null,
  threads: new Map(),
  drafts: new Map(),
  started: new Map(),
  unread: 0,
};

const EMPTY_THREAD: Thread = {
  messages: [],
  outbox: [],
  loaded: false,
  error: null,
  hasOlder: false,
  loadingOlder: false,
  olderError: null,
};

const DRAFT_PREFIX = 'listing:';
export const draftKey = (listingId: string) => `${DRAFT_PREFIX}${listingId}`;

let state = EMPTY_STATE;
const listeners = new Set<() => void>();

export function getChatState(): ChatState {
  return state;
}

export function subscribeChat(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function update(patch: Partial<ChatState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

function updateThread(key: string, patch: Partial<Thread>) {
  const thread = state.threads.get(key);
  if (thread) update({ threads: new Map(state.threads).set(key, { ...thread, ...patch }) });
}

// Rośnie przy wylogowaniu; odpowiedzi na zapytania poprzedniego użytkownika są pomijane.
let session = 0;

/**
 * Do którego id znamy WSZYSTKIE wiadomości rozmowy. Przesuwają go tylko odpowiedzi REST: wiadomość
 * z gniazda może przyjść, zanim dociągniemy te, które ominęły nas bez połączenia.
 */
const syncedTo = new Map<string, number>();
/** Rozmowy widoczne teraz na ekranie. */
const openThreads = new Set<string>();
export const isThreadOpen = (id: string) => openThreads.has(id);

/** Zdjęcia wysłane z tego telefonu (`client_id` → plik): po potwierdzeniu nie pobieramy ich z serwera. */
const sentPhotos = new Map<string, string>();
export const getSentPhoto = (clientId: string) => sentPhotos.get(clientId);

subscribeAuth(() => {
  if (getAuthStatus() === 'signedIn') return;
  session += 1;
  syncedTo.clear();
  openThreads.clear();
  sentPhotos.clear();
  // Prywatne zdjęcia z rozmów nie mogą zostać w telefonie po wylogowaniu.
  void Image.clearDiskCache().catch(() => undefined);
  void Image.clearMemoryCache().catch(() => undefined);
  catchingUp.clear();
  loadingLatest.clear();
  reading.clear();
  fetchingUnknown.clear();
  clearTimeout(unreadTimer);
  // Wiadomość, która utknęła bez sieci, wstrzymałaby wiadomości następnej osoby nawet na minutę.
  queue = Promise.resolve();
  update(EMPTY_STATE);
});

const isMissing = (error: unknown) => isAxiosError(error) && error.response?.status === 404;

// ---- Rozmowy ----

/** Odpowiedź mogła powstać przed zdarzeniem, które już znamy, więc nie cofa ostatniej wiadomości ani odczytów. */
function mergeConversation(known: Conversation | undefined, next: Conversation): Conversation {
  if (!known) return next;
  const outdated = known.last_message.id > next.last_message.id || known.my_last_read_id > next.my_last_read_id;
  return {
    ...next,
    last_message: known.last_message.id > next.last_message.id ? known.last_message : next.last_message,
    unread_count: outdated ? known.unread_count : next.unread_count,
    my_last_read_id: Math.max(known.my_last_read_id, next.my_last_read_id),
    other_last_read_id: Math.max(known.other_last_read_id, next.other_last_read_id),
  };
}

function withConversations(items: Conversation[]): Map<string, Conversation> {
  const conversations = new Map(state.conversations);
  for (const item of items) conversations.set(item.id, mergeConversation(conversations.get(item.id), item));
  return conversations;
}

/** Dodaje rozmowę do stanu, a do listy tylko wtedy, gdy ta jest już pobrana. */
function putConversation(conversation: Conversation) {
  update({
    conversations: withConversations([conversation]),
    listIds: state.listIds && new Set(state.listIds).add(conversation.id),
  });
}

let listRequest = 0;

/** Pobiera listę od nowa, w dotychczasowej długości. Zwraca komunikat błędu albo undefined. */
export async function refreshConversations(): Promise<string | undefined> {
  const at = session;
  const request = ++listRequest;
  const limit = Math.min(CHAT_MAX_PAGE_SIZE, Math.max(CONVERSATIONS_PAGE_SIZE, state.listIds?.size ?? 0));
  try {
    const page = await fetchConversations({ limit, offset: 0 });
    if (at !== session || request !== listRequest) return undefined;
    const conversations = withConversations(page.items);
    const ids = new Set(page.items.map((item) => item.id));
    // Rozmowy, które ożyły już po przygotowaniu odpowiedzi.
    const newest = Math.max(0, ...page.items.map((item) => item.last_message.id));
    for (const item of conversations.values()) if (item.last_message.id > newest) ids.add(item.id);
    update({
      conversations,
      listIds: ids,
      listNextOffset: page.next_offset,
      listError: null,
      listLoadingMore: false,
      listMoreError: null,
    });
    return undefined;
  } catch (error) {
    if (at !== session || request !== listRequest) return undefined;
    const message = getErrorMessage(error, translate('chat.listFailed'));
    update({ listLoadingMore: false, listError: state.listIds ? null : message });
    return message;
  }
}

export function retryConversations() {
  update({ listError: null });
  void refreshConversations();
}

export async function loadMoreConversations() {
  if (state.listLoadingMore || !state.listIds || state.listNextOffset === null) return;
  const at = session;
  const request = listRequest;
  update({ listLoadingMore: true, listMoreError: null });
  try {
    const before = state.listIds.size;
    let offset: number | null = state.listNextOffset;
    // Strona z samymi powtórzeniami (nowe rozmowy przesunęły offsety) nie wydłuża listy.
    while (offset !== null && state.listIds.size === before) {
      const page = await fetchConversations({ limit: CONVERSATIONS_PAGE_SIZE, offset });
      if (at !== session || request !== listRequest) return;
      offset = page.next_offset;
      update({
        conversations: withConversations(page.items),
        listIds: new Set([...state.listIds, ...page.items.map((item) => item.id)]),
        listNextOffset: offset,
      });
    }
    update({ listLoadingMore: false });
  } catch (error) {
    if (at !== session || request !== listRequest) return;
    update({ listLoadingMore: false, listMoreError: getErrorMessage(error, translate('chat.listFailed')) });
  }
}

function forgetConversation(id: string) {
  const conversations = new Map(state.conversations);
  conversations.delete(id);
  const listIds = state.listIds && new Set(state.listIds);
  listIds?.delete(id);
  update({ conversations, listIds });
}

/** Pobiera jedną rozmowę (np. po blokadzie, o której nie ma zdarzenia). */
export async function refreshConversation(id: string): Promise<'ok' | 'missing' | 'error'> {
  const at = session;
  try {
    const conversation = await fetchConversation(id);
    if (at !== session) return 'error';
    putConversation(conversation);
    void markRead(id);
    return 'ok';
  } catch (error) {
    if (at !== session) return 'error';
    if (isMissing(error)) {
      forgetConversation(id);
      updateThread(id, { loaded: false, error: translate('chat.notFound') });
      return 'missing';
    }
    return 'error';
  }
}

/** Odświeża wszystkie znane rozmowy z daną osobą (po zablokowaniu albo odblokowaniu). */
export async function refreshConversationsWith(userId: string) {
  const ids = [...state.conversations.values()].filter((item) => item.other_user.id === userId).map((item) => item.id);
  await Promise.all(ids.map((id) => refreshConversation(id)));
}

const fetchingUnknown = new Set<string>();

function fetchUnknown(id: string) {
  if (fetchingUnknown.has(id)) return;
  fetchingUnknown.add(id);
  void refreshConversation(id).finally(() => fetchingUnknown.delete(id));
}

// ---- Licznik nieprzeczytanych ----

let unreadTimer: ReturnType<typeof setTimeout> | undefined;
let unreadRequest = 0;

/** Licznik liczy serwer; kilka zdarzeń pod rząd daje jedno zapytanie. */
export function refreshUnread() {
  clearTimeout(unreadTimer);
  unreadTimer = setTimeout(async () => {
    const at = session;
    const request = ++unreadRequest;
    try {
      const unread = await fetchUnreadCount();
      if (at === session && request === unreadRequest) update({ unread });
    } catch (error) {
      console.log('Nie udało się pobrać licznika wiadomości:', getErrorMessage(error, 'błąd'));
    }
  }, 400);
}

// ---- Wiadomości ----

function findOutgoing(clientId: string): { key: string; item: OutgoingMessage } | undefined {
  for (const [key, thread] of state.threads) {
    const item = thread.outbox.find((message) => message.clientId === clientId);
    if (item) return { key, item };
  }
  return undefined;
}

function updateOutgoing(clientId: string, patch: Partial<OutgoingMessage>) {
  const found = findOutgoing(clientId);
  if (!found) return;
  const outbox = state.threads.get(found.key)?.outbox ?? [];
  updateThread(found.key, {
    outbox: outbox.map((item) => (item.clientId === clientId ? { ...item, ...patch } : item)),
  });
}

/** Pierwsza wiadomość dotarła: ekran nowej rozmowy staje się zwykłą rozmową. */
function promoteDraft(key: string, message: Message) {
  const draft = state.threads.get(key);
  if (!draft) return;
  const id = message.conversation_id;
  const existing = state.threads.get(id);
  const threads = new Map(state.threads);
  threads.delete(key);
  threads.set(
    id,
    existing
      ? { ...existing, outbox: [...existing.outbox, ...draft.outbox] }
      : // Rozmowa mogła już istnieć (np. zaczęta na innym telefonie), więc starsze wiadomości trzeba sprawdzić.
        { ...EMPTY_THREAD, outbox: draft.outbox, loaded: true, hasOlder: true },
  );
  if (!existing) syncedTo.set(id, message.id);
  update({ threads, started: new Map(state.started).set(key.slice(DRAFT_PREFIX.length), id) });
}

/** Jedyne wejście dla wiadomości z serwera, niezależnie od drogi, którą przyszły (od najstarszej). */
function ingest(conversationId: string, incoming: Message[]) {
  if (incoming.length === 0) return;
  for (const message of incoming) {
    if (!message.is_mine || !message.client_id) continue;
    const found = findOutgoing(message.client_id);
    if (found && found.key !== conversationId) promoteDraft(found.key, message);
  }

  const thread = state.threads.get(conversationId);
  if (thread) {
    const confirmed = new Set(incoming.filter((message) => message.is_mine).map((message) => message.client_id));
    updateThread(conversationId, {
      messages: mergeMessages(thread.messages, incoming),
      outbox: thread.outbox.filter((item) => !confirmed.has(item.clientId)),
    });
  }

  const conversation = state.conversations.get(conversationId);
  if (!conversation) {
    fetchUnknown(conversationId);
    return;
  }
  const fresh = incoming.filter((message) => message.id > conversation.last_message.id);
  const last = fresh.at(-1);
  if (last) {
    const unread = fresh.filter((message) => !message.is_mine && message.id > conversation.my_last_read_id).length;
    putConversation({ ...conversation, last_message: last, unread_count: conversation.unread_count + unread });
  }
  void markRead(conversationId);
}

const loadingLatest = new Set<string>();

async function loadLatest(id: string) {
  if (loadingLatest.has(id)) return;
  loadingLatest.add(id);
  const at = session;
  updateThread(id, { error: null });
  try {
    const page = await fetchMessages(id);
    if (at !== session) return;
    syncedTo.set(id, page.items.at(-1)?.id ?? 0);
    updateThread(id, { loaded: true, hasOlder: page.has_more });
    ingest(id, page.items);
  } catch (error) {
    if (at === session) updateThread(id, { error: getErrorMessage(error, translate('chat.messagesFailed')) });
  } finally {
    if (at === session) loadingLatest.delete(id);
  }
}

/** `again` = w trakcie pobierania poproszono o kolejne (np. wróciło połączenie). */
const catchingUp = new Map<string, { again: boolean }>();

/** Dociąga wiadomości nowsze niż ostatnia pewna. Błąd pomijamy: ponowi je następne połączenie. */
async function catchUp(id: string) {
  const running = catchingUp.get(id);
  if (running) {
    running.again = true;
    return;
  }
  const at = session;
  const task = { again: false };
  catchingUp.set(id, task);
  do {
    task.again = false;
    try {
      let hasMore = true;
      while (hasMore) {
        const page = await fetchMessages(id, { after: syncedTo.get(id) ?? 0, limit: CHAT_MAX_PAGE_SIZE });
        if (at !== session) return;
        const last = page.items.at(-1);
        if (last) syncedTo.set(id, last.id);
        ingest(id, page.items);
        hasMore = page.has_more && last !== undefined;
      }
    } catch (error) {
      if (at !== session) return;
      console.log('Nie udało się dociągnąć wiadomości:', getErrorMessage(error, 'błąd'));
    }
  } while (task.again);
  catchingUp.delete(id);
}

function syncThread(id: string) {
  if (state.threads.get(id)?.loaded) void catchUp(id);
  else void loadLatest(id);
  void refreshConversation(id);
}

/** Rozmowa jest widoczna: pobiera wiadomości i oznacza je jako przeczytane. Zwraca funkcję zamykającą. */
export function openThread(id: string): () => void {
  if (!state.threads.has(id)) update({ threads: new Map(state.threads).set(id, EMPTY_THREAD) });
  openThreads.add(id);
  syncThread(id);
  return () => {
    openThreads.delete(id);
  };
}

export async function loadOlderMessages(id: string) {
  const thread = state.threads.get(id);
  const oldest = thread?.messages[0];
  if (!thread?.loaded || !thread.hasOlder || thread.loadingOlder || !oldest) return;
  const at = session;
  updateThread(id, { loadingOlder: true, olderError: null });
  try {
    const page = await fetchMessages(id, { before: oldest.id });
    if (at !== session) return;
    updateThread(id, {
      messages: mergeMessages(state.threads.get(id)?.messages ?? [], page.items),
      hasOlder: page.has_more,
      loadingOlder: false,
    });
  } catch (error) {
    if (at !== session) return;
    updateThread(id, {
      loadingOlder: false,
      olderError: getErrorMessage(error, translate('chat.olderFailed')),
    });
  }
}

/** Trwające zapisy odczytu: rozmowa → najwyższe wysłane id. */
const reading = new Map<string, number>();

async function markRead(id: string) {
  const thread = state.threads.get(id);
  const conversation = state.conversations.get(id);
  const top = thread?.messages.at(-1)?.id;
  if (!openThreads.has(id) || !thread?.loaded || !conversation || top === undefined) return;
  const hasUnread = thread.messages.some((message) => !message.is_mine && message.id > conversation.my_last_read_id);
  if (!hasUnread || (reading.get(id) ?? 0) >= top) return;

  const at = session;
  reading.set(id, top);
  try {
    await putRead(id, top);
    if (at === session) applyRead(id, true, top);
  } catch (error) {
    // Ponowi to następna wiadomość albo powrót połączenia.
    console.log('Nie udało się oznaczyć wiadomości jako przeczytanych:', getErrorMessage(error, 'błąd'));
  } finally {
    if (at === session && reading.get(id) === top) reading.delete(id);
  }
}

function applyRead(id: string, byMe: boolean, lastReadId: number) {
  const conversation = state.conversations.get(id);
  if (byMe) refreshUnread();
  if (!conversation) return;
  if (!byMe) {
    if (lastReadId > conversation.other_last_read_id) putConversation({ ...conversation, other_last_read_id: lastReadId });
    return;
  }
  if (lastReadId <= conversation.my_last_read_id) return;
  const allRead = lastReadId >= conversation.last_message.id;
  // Bezpośrednio, a nie przez putConversation(): scalanie chroni licznik przed starszymi odpowiedziami.
  update({
    conversations: new Map(state.conversations).set(id, {
      ...conversation,
      my_last_read_id: lastReadId,
      unread_count: allRead ? 0 : conversation.unread_count,
    }),
  });
  if (!allRead) void refreshConversation(id);
}

// ---- Wysyłanie ----

/** Przygotowuje ekran nowej rozmowy; na serwerze powstanie ona z pierwszą wiadomością. */
export function startDraft(listingId: string, draft: ChatDraft) {
  const key = draftKey(listingId);
  const threads = new Map(state.threads);
  if (!threads.has(key)) threads.set(key, { ...EMPTY_THREAD, loaded: true });
  const started = new Map(state.started);
  started.delete(listingId);
  update({ threads, started, drafts: new Map(state.drafts).set(listingId, draft) });
}

/** Rozmowa w sprawie ogłoszenia, jeśli już jest (kupujący ma najwyżej jedną). */
export async function findConversation(listingId: string): Promise<string | null> {
  const at = session;
  const { items } = await fetchConversations({ listing_id: listingId, limit: 1 });
  const found = items[0];
  if (!found || at !== session) return null;
  putConversation(found);
  return found.id;
}

// Wysyłamy po kolei, żeby szybko pisane wiadomości nie zamieniły się miejscami.
let queue: Promise<void> = Promise.resolve();

function enqueue(clientId: string) {
  queue = queue.then(() => deliver(clientId));
}

async function deliver(clientId: string) {
  const found = findOutgoing(clientId);
  if (found?.item.status !== 'sending') return;
  const at = session;
  const { key, item } = found;
  const message = { body: item.body, client_id: clientId };
  const isDraft = key.startsWith(DRAFT_PREFIX);
  try {
    const listingId = key.slice(DRAFT_PREFIX.length);
    let sent: Message;
    if (item.photo) {
      const image = { ...message, uri: item.photo.uri };
      sent = isDraft ? await postFirstImage(listingId, image) : await postImage(key, image);
    } else {
      sent = isDraft ? await postFirstMessage(listingId, message) : await postMessage(key, message);
    }
    if (at !== session) return;
    ingest(sent.conversation_id, [sent]);
    socket.wake();
  } catch (error) {
    if (at !== session) return;
    updateOutgoing(clientId, { status: 'failed', error: getSendErrorMessage(error) });
    if (isAxiosError(error) && !error.response) {
      // Bez sieci kolejne i tak by się nie udały, a każda czekałaby na swój limit czasu.
      for (const thread of state.threads.values()) {
        for (const waiting of thread.outbox) {
          if (waiting.status === 'sending') {
            updateOutgoing(waiting.clientId, { status: 'failed', error: getSendErrorMessage(error) });
          }
        }
      }
    }
    const code = getErrorDetail(error)?.code;
    // Rozmówca stał się niedostępny: rozmowa pokaże, że nie można pisać.
    if (!isDraft && (code === 'USER_BLOCKED' || code === 'RECIPIENT_UNAVAILABLE')) void refreshConversation(key);
  }
}

/** Pokazuje wiadomość od razu i wysyła ją w tle. `key` to id rozmowy albo `draftKey()`. */
export function sendMessage(key: string, body: string, photos: UploadPhoto[] = []) {
  const thread = state.threads.get(key);
  const text = body.trim();
  if (!thread || (!text && photos.length === 0)) return;
  // Wiadomość ma najwyżej jedno zdjęcie; podpis idzie z pierwszym.
  const items = (photos.length > 0 ? photos : [null]).map((photo, index): OutgoingMessage => ({
    clientId: Crypto.randomUUID(),
    body: index === 0 ? text : '',
    photo,
    createdAt: Date.now(),
    status: 'sending',
    error: null,
  }));
  updateThread(key, { outbox: [...thread.outbox, ...items] });
  for (const { clientId, photo } of items) {
    if (photo) sentPhotos.set(clientId, photo.uri);
    enqueue(clientId);
  }
}

export function retryMessage(clientId: string) {
  if (findOutgoing(clientId)?.item.status !== 'failed') return;
  updateOutgoing(clientId, { status: 'sending', error: null });
  enqueue(clientId);
}

/** Usuwa z ekranu wiadomość, której nie udało się wysłać. */
export function discardMessage(clientId: string) {
  const found = findOutgoing(clientId);
  if (found?.item.status !== 'failed') return;
  const outbox = state.threads.get(found.key)?.outbox ?? [];
  updateThread(found.key, { outbox: outbox.filter((item) => item.clientId !== clientId) });
}

// ---- Połączenie na żywo ----

const socket = new ChatSocket({
  // http → ws, https → wss.
  url: `${API_URL.replace(/^http/, 'ws')}/api/chat/ws`,
  getToken: getAccessToken,
  refreshToken: async () => (await refreshSessionOrExpire()) !== 'expired',
  onReady: () => {
    void refreshConversations();
    refreshUnread();
    for (const id of openThreads) syncThread(id);
  },
  onEvent: (event) => {
    if (event.type === 'message') {
      ingest(event.message.conversation_id, [event.message]);
      if (!event.message.is_mine) refreshUnread();
    } else {
      applyRead(event.conversation_id, event.by_me, event.last_read_id);
    }
  },
});

export const startChatConnection = () => socket.start();
export const stopChatConnection = () => socket.stop();
