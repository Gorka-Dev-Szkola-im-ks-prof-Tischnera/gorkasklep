import type { Conversation, Message } from '@/api/chat';
import {
  discardMessage,
  draftKey,
  getChatState,
  openThread,
  retryMessage,
  sendMessage,
  startChatConnection,
  startDraft,
} from '@/api/chatStore';
import { clearSession, storeSession } from '@/api/client';
import { flush, on, requestsTo, resetServer, type FakeRequest } from '@/test/server';

// Zamiast gniazda: test sam zgłasza połączenie i zdarzenia.
const mockSocket: { handlers?: { onReady: () => void; onEvent: (event: unknown) => void } } = {};
jest.mock('@/api/chatSocket', () => ({
  ChatSocket: class {
    handlers: typeof mockSocket.handlers;
    constructor(handlers: typeof mockSocket.handlers) {
      this.handlers = handlers;
    }
    start() {
      mockSocket.handlers = this.handlers;
    }
    stop() {}
    wake() {}
  },
}));
jest.mock('expo-image', () => ({
  Image: { clearDiskCache: jest.fn(async () => true), clearMemoryCache: jest.fn(async () => true) },
}));
let mockIds = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `klient-${++mockIds}` }));

const MESSAGES = 'GET /api/chat/c1/messages';
const SEND = 'POST /api/chat/c1/messages';

const message = (id: number, extra: Partial<Message> = {}): Message => ({
  id,
  conversation_id: 'c1',
  client_id: null,
  body: `wiadomość ${id}`,
  image: null,
  is_mine: false,
  created_at: '2026-12-22T10:00:00',
  ...extra,
});

const conversation = (last: Message): Conversation => ({
  id: 'c1',
  created_at: '2026-12-22T10:00:00',
  role: 'buyer',
  can_send: true,
  blocked_by_me: false,
  listing: { id: 'l1', name: 'Rower', price: 50, main_image: null, is_available: true },
  other_user: { id: 'u2', username: 'jan', avatar_url: null },
  unread_count: 0,
  my_last_read_id: 0,
  other_last_read_id: 0,
  last_message: last,
});

/** Wiadomości na „serwerze”. */
let stored: Message[];
const thread = (key = 'c1') => getChatState().threads.get(key)!;
const ids = () => thread().messages.map((item) => item.id);

async function settle() {
  for (let i = 0; i < 10; i++) await flush();
}

function accept({ body }: FakeRequest) {
  const { client_id, body: text } = body as { client_id: string; body: string };
  // Jak backend: to samo client_id nie tworzy drugiej wiadomości.
  let saved = stored.find((item) => item.client_id === client_id);
  if (!saved) {
    saved = message(stored.length + 1, { client_id, body: text, is_mine: true });
    stored.push(saved);
  }
  return { status: 201, data: saved };
}

beforeEach(async () => {
  resetServer();
  stored = [message(1), message(2)];
  on(MESSAGES, ({ params }) => {
    const { after = 0 } = (params ?? {}) as { after?: number };
    return { status: 200, data: { items: stored.filter((item) => item.id > after), has_more: false } };
  });
  on('GET /api/chat/c1', () => ({ status: 200, data: conversation(stored.at(-1)!) }));
  on('GET /api/chat', () => ({ status: 200, data: { items: [conversation(stored.at(-1)!)], next_offset: null } }));
  on('GET /api/chat/unread', () => ({ status: 200, data: { unread_count: 0 } }));
  on('PUT /api/chat/c1/read', () => ({ status: 204 }));
  await storeSession({ access_token: 'a', refresh_token: 'r' });
  startChatConnection();
});
afterEach(async () => {
  await settle();
  await clearSession();
});

test('ta sama wiadomość z REST i z gniazda pokazuje się raz', async () => {
  openThread('c1');
  await settle();
  mockSocket.handlers!.onEvent({ type: 'message', message: message(2) });
  mockSocket.handlers!.onEvent({ type: 'message', message: message(3) });
  mockSocket.handlers!.onEvent({ type: 'message', message: message(3) });
  expect(ids()).toEqual([1, 2, 3]);
});

test('po powrocie połączenia dociąga pominięte wiadomości, mimo że gniazdo dało już nowszą', async () => {
  openThread('c1');
  await settle();
  // Wiadomość 3 przepadła bez połączenia, a 4 przyszła gniazdem przed dociąganiem.
  stored.push(message(3), message(4));
  mockSocket.handlers!.onEvent({ type: 'message', message: message(4) });
  expect(ids()).toEqual([1, 2, 4]);
  mockSocket.handlers!.onReady();
  await settle();
  expect(requestsTo(MESSAGES).at(-1)?.params).toMatchObject({ after: 2 });
  expect(ids()).toEqual([1, 2, 3, 4]);
});

test('wysłana wiadomość jest widoczna od razu, a po potwierdzeniu nie dubluje się', async () => {
  on(SEND, accept);
  openThread('c1');
  await settle();
  sendMessage('c1', '  Cześć  ');
  expect(thread().outbox).toMatchObject([{ body: 'Cześć', status: 'sending' }]);
  await settle();
  expect(thread().outbox).toEqual([]);
  expect(ids()).toEqual([1, 2, 3]);
});

test('ponowienie używa tego samego client_id, więc serwer nie zapisze wiadomości dwa razy', async () => {
  openThread('c1');
  await settle();
  // Serwer zapisał wiadomość, ale odpowiedź nie dotarła.
  on(SEND, (request) => {
    accept(request);
    return 'offline';
  });
  sendMessage('c1', 'Cześć');
  await settle();
  const [failed] = thread().outbox;
  expect(failed.status).toBe('failed');
  on(SEND, accept);
  retryMessage(failed.clientId);
  await settle();
  const sent = requestsTo(SEND).map(({ body }) => (body as { client_id: string }).client_id);
  expect(sent).toEqual([failed.clientId, failed.clientId]);
  expect(ids()).toEqual([1, 2, 3]);
  expect(thread().outbox).toEqual([]);
});

test('nieudaną wiadomość można usunąć, a pustej nie da się wysłać', async () => {
  on(SEND, () => ({ status: 500 }));
  openThread('c1');
  await settle();
  sendMessage('c1', '   ');
  expect(thread().outbox).toEqual([]);
  sendMessage('c1', 'Cześć');
  await settle();
  discardMessage(thread().outbox[0].clientId);
  expect(thread().outbox).toEqual([]);
});

test('pierwsza wiadomość zamienia szkic w rozmowę', async () => {
  stored = [];
  on('POST /api/chat', accept);
  const { listing, other_user } = conversation(message(1));
  startDraft('l1', { listing, other_user });
  sendMessage(draftKey('l1'), 'Czy aktualne?');
  await settle();
  expect(requestsTo('POST /api/chat')[0].body).toMatchObject({ listing_id: 'l1', body: 'Czy aktualne?' });
  expect(getChatState().started.get('l1')).toBe('c1');
  expect(getChatState().threads.has(draftKey('l1'))).toBe(false);
  expect(ids()).toEqual([1]);
});

test('wylogowanie usuwa rozmowy z pamięci', async () => {
  openThread('c1');
  await settle();
  expect(getChatState().conversations.size).toBe(1);
  await clearSession();
  expect(getChatState().conversations.size).toBe(0);
  expect(getChatState().threads.size).toBe(0);
});
