import { Image } from 'expo-image';

import type { Conversation, Message } from '@/api/chat';
import { mergeMessages } from '@/api/chat';
import {
  discardMessage,
  draftKey,
  getChatState,
  openThread,
  retryMessage,
  sendMessage,
  startChatConnection,
  startDraft,
  stopChatConnection,
} from '@/api/chatStore';
import { clearSession, storeSession } from '@/api/client';

import { deferred, type FakeRequest, type Reply, settle, startFakeServer } from '@/test/android/fakeServer';

jest.mock('expo-image', () => ({
  Image: { clearDiskCache: jest.fn(async () => true), clearMemoryCache: jest.fn(async () => true) },
}));

const ROOM = 'rozmowa-1';
const LISTING = 'ogloszenie-1';
const MESSAGES = `/api/chat/${ROOM}/messages`;

// ---- Serwer czatu: trzyma wiadomości i jak backend nie zapisuje drugi raz tego samego `client_id`. ----

let saved: Message[] = [];
let requests: FakeRequest[] = [];
/** Podmienia odpowiedź na wysłanie wiadomości; `undefined` = normalna. */
let onPost: (request: FakeRequest, save: () => Reply) => Reply | Promise<Reply> = (_request, save) => save();

function message(id: number, patch: Partial<Message> = {}): Message {
  return {
    id,
    conversation_id: ROOM,
    client_id: null,
    body: `wiadomość ${id}`,
    image: null,
    is_mine: false,
    created_at: '2026-12-24T10:00:00.000000',
    ...patch,
  };
}

function conversation(): Conversation {
  return {
    id: ROOM,
    created_at: '2026-12-24T09:00:00',
    role: 'buyer',
    can_send: true,
    blocked_by_me: false,
    listing: { id: LISTING, name: 'Rower', price: 100, main_image: null, is_available: true },
    other_user: { id: 'osoba-2', username: 'ola', avatar_url: null },
    unread_count: 0,
    my_last_read_id: 0,
    other_last_read_id: 0,
    last_message: saved.at(-1) ?? message(0),
  };
}

const field = (body: any, name: string) => (body instanceof FormData ? body.get(name) : body[name]) as string | null;

function saveMessage({ body }: FakeRequest): Reply {
  const clientId = field(body, 'client_id');
  let sent = saved.find((item) => item.client_id === clientId);
  if (!sent) {
    sent = message((saved.at(-1)?.id ?? 0) + 1, {
      client_id: clientId,
      body: field(body, 'body') ?? '',
      is_mine: true,
    });
    saved.push(sent);
  }
  return { status: 201, data: sent };
}

function answer(request: FakeRequest): Reply | Promise<Reply> {
  const { method, path, params } = request;
  if (method === 'POST') return onPost(request, () => saveMessage(request));
  if (method === 'PUT') return { status: 204 };
  if (path === MESSAGES) {
    const items = saved.filter((item) => item.id > Number(params.after ?? 0));
    return { status: 200, data: { items, has_more: false } };
  }
  if (path === `/api/chat/${ROOM}`) return { status: 200, data: conversation() };
  if (path === '/api/chat/unread') return { status: 200, data: { unread_count: 0 } };
  return { status: 200, data: { items: saved.length > 0 ? [conversation()] : [], next_offset: null } };
}

const posts = () => requests.filter((request) => request.method === 'POST');
const thread = (key = ROOM) => getChatState().threads.get(key);
const ids = () => thread()?.messages.map((item) => item.id);
/** Wartości `after` z kolejnych dociągnięć wiadomości. */
const cursors = () => requests.flatMap(({ path, params }) => (path === MESSAGES && 'after' in params ? [params.after] : []));

// ---- WebSocket sterowany przez test. ----

class FakeSocket {
  static readonly OPEN = 1;
  static all: FakeSocket[] = [];
  static get last() {
    return FakeSocket.all[FakeSocket.all.length - 1];
  }

  readyState = 1;
  sent: string[] = [];
  onopen?: () => void;
  onmessage?: (event: { data: string }) => void;
  onclose?: (event: { code: number }) => void;

  constructor(readonly url: string) {
    FakeSocket.all.push(this);
  }
  send(data: string) {
    this.sent.push(data);
  }
  close() {}
  receive(event: object) {
    this.onmessage?.({ data: JSON.stringify(event) });
  }
}

const realWebSocket = globalThis.WebSocket;

/** Połączenie gotowe do pracy: serwer przyjął token. */
async function connect() {
  startChatConnection();
  FakeSocket.last.onopen?.();
  FakeSocket.last.receive({ type: 'ready' });
  await settle();
}

async function reconnect() {
  stopChatConnection();
  await connect();
}

beforeEach(async () => {
  globalThis.WebSocket = FakeSocket as unknown as typeof WebSocket;
  FakeSocket.all = [];
  saved = [];
  onPost = (_request, save) => save();
  requests = startFakeServer(answer);
  await storeSession({ access_token: 'access-1', refresh_token: 'refresh-1' });
});

afterEach(async () => {
  jest.useRealTimers();
  stopChatConnection();
  // Wylogowanie zeruje cały stan czatu.
  await clearSession();
  globalThis.WebSocket = realWebSocket;
});

describe('ponawianie wysyłki', () => {
  beforeEach(async () => {
    openThread(ROOM);
    await settle();
  });

  test('używa tego samego client_id, a inna wiadomość dostaje nowy', async () => {
    onPost = () => 'offline';
    sendMessage(ROOM, '  Cześć!  ');
    await settle();

    const [failed] = thread()?.outbox ?? [];
    expect(failed).toMatchObject({ body: 'Cześć!', status: 'failed' });
    expect(failed.error).toBe('Brak połączenia z serwerem. Spróbuj ponownie.');

    onPost = (_request, save) => save();
    retryMessage(failed.clientId);
    sendMessage(ROOM, 'Druga');
    await settle();

    const [first, retried, second] = posts().map((request) => request.body);
    expect(first).toEqual({ body: 'Cześć!', client_id: failed.clientId });
    expect(retried).toEqual(first);
    expect(second.client_id).not.toBe(failed.clientId);
    expect(thread()?.outbox).toEqual([]);
    expect(thread()?.messages.map((item) => item.body)).toEqual(['Cześć!', 'Druga']);
  });

  test('nie tworzy duplikatu, gdy serwer zapisał wiadomość, ale odpowiedź przepadła', async () => {
    onPost = (_request, save) => {
      save();
      return 'offline';
    };
    sendMessage(ROOM, 'Cześć!');
    await settle();
    expect(thread()?.outbox).toHaveLength(1);

    onPost = (_request, save) => save();
    retryMessage(thread()!.outbox[0].clientId);
    await settle();

    expect(saved).toHaveLength(1);
    expect(ids()).toEqual([1]);
    expect(thread()?.outbox).toEqual([]);
  });

  test('zdjęcie też zachowuje client_id', async () => {
    onPost = () => ({ status: 500 });
    sendMessage(ROOM, 'Opis', [{ uri: 'file:///1.jpg', width: 10, height: 10 }, { uri: 'file:///2.jpg', width: 10, height: 10 }]);
    await settle();
    const outbox = thread()!.outbox;
    // Jedna wiadomość = jedno zdjęcie; podpis idzie z pierwszym.
    expect(outbox.map((item) => item.body)).toEqual(['Opis', '']);

    onPost = (_request, save) => save();
    retryMessage(outbox[0].clientId);
    retryMessage(outbox[1].clientId);
    await settle();

    const sentIds = posts().map((request) => field(request.body, 'client_id'));
    expect(posts().every((request) => request.path === `${MESSAGES}/image`)).toBe(true);
    expect(sentIds).toEqual([outbox[0].clientId, outbox[1].clientId, outbox[0].clientId, outbox[1].clientId]);
    expect(thread()?.messages).toHaveLength(2);
  });

  test('podwójne dotknięcie „Ponów” wysyła raz', async () => {
    onPost = () => 'offline';
    sendMessage(ROOM, 'Cześć!');
    await settle();
    const { clientId } = thread()!.outbox[0];

    const reply = deferred<Reply>();
    onPost = async (_request, save) => {
      await reply.promise;
      return save();
    };
    retryMessage(clientId);
    retryMessage(clientId);
    reply.resolve({ status: 200 });
    await settle();

    expect(posts()).toHaveLength(2);
    expect(ids()).toEqual([1]);
  });

  test('bez sieci czekające wiadomości nie są wysyłane po kolei, a po ponowieniu zachowują kolejność', async () => {
    onPost = () => 'offline';
    sendMessage(ROOM, 'jeden');
    sendMessage(ROOM, 'dwa');
    sendMessage(ROOM, 'trzy');
    await settle();
    expect(posts()).toHaveLength(1);
    const outbox = thread()!.outbox;
    expect(outbox.map((item) => item.status)).toEqual(['failed', 'failed', 'failed']);

    onPost = (_request, save) => save();
    for (const { clientId } of outbox) retryMessage(clientId);
    await settle();
    expect(thread()?.messages.map((item) => item.body)).toEqual(['jeden', 'dwa', 'trzy']);
  });

  test('usuniętej wiadomości nie da się już ponowić', async () => {
    onPost = () => 'offline';
    sendMessage(ROOM, 'Cześć!');
    await settle();
    const { clientId } = thread()!.outbox[0];

    discardMessage(clientId);
    retryMessage(clientId);
    await settle();

    expect(thread()?.outbox).toEqual([]);
    expect(posts()).toHaveLength(1);
  });

  test.each([
    [{ status: 429, data: { detail: 'Zwolnij' }, headers: { 'retry-after': '30' } }, 'Zwolnij (za 30 s)'],
    [{ status: 422, data: { detail: [{ msg: 'too long' }] } }, 'Wiadomość musi mieć od 1 do 2000 znaków.'],
  ])('odmowa serwera %j zostaje przy wiadomości', async (reply, error) => {
    onPost = () => reply;
    sendMessage(ROOM, 'Cześć!');
    await settle();
    expect(thread()?.outbox).toMatchObject([{ status: 'failed', error }]);
  });
});

describe('pierwsza wiadomość o ogłoszeniu', () => {
  test('ponowienie zachowuje client_id, a szkic staje się rozmową', async () => {
    const { listing, other_user } = conversation();
    startDraft(LISTING, { listing, other_user });
    onPost = (_request, save) => {
      save();
      return 'offline';
    };
    sendMessage(draftKey(LISTING), 'Aktualne?');
    await settle();

    onPost = (_request, save) => save();
    retryMessage(thread(draftKey(LISTING))!.outbox[0].clientId);
    await settle();

    const [first, retried] = posts();
    expect(first.path).toBe('/api/chat');
    expect(first.body).toMatchObject({ listing_id: LISTING, body: 'Aktualne?' });
    expect(retried.body).toEqual(first.body);
    expect(getChatState().started.get(LISTING)).toBe(ROOM);
    expect(thread(draftKey(LISTING))).toBeUndefined();
    expect(ids()).toEqual([1]);
    expect(thread()?.outbox).toEqual([]);
  });
});

describe('bez powtórzeń', () => {
  test('mergeMessages łączy po id i sortuje', () => {
    const merged = mergeMessages([message(1), message(3)], [message(3, { body: 'nowsza' }), message(2)]);
    expect(merged.map((item) => item.id)).toEqual([1, 2, 3]);
    expect(merged[2].body).toBe('nowsza');
  });

  test('ta sama wiadomość z REST i z gniazda jest jedna', async () => {
    saved = [message(1), message(2)];
    openThread(ROOM);
    await connect();

    FakeSocket.last.receive({ type: 'message', message: message(2) });
    FakeSocket.last.receive({ type: 'message', message: message(3) });
    FakeSocket.last.receive({ type: 'message', message: message(3) });

    expect(ids()).toEqual([1, 2, 3]);
  });

  test('moja wiadomość z gniazda potwierdza wysłaną, zanim przyjdzie odpowiedź na POST', async () => {
    openThread(ROOM);
    await connect();
    const reply = deferred<Reply>();
    onPost = () => reply.promise;
    sendMessage(ROOM, 'Cześć!');
    await settle();
    const { clientId } = thread()!.outbox[0];
    const echo = message(1, { is_mine: true, client_id: clientId, body: 'Cześć!' });

    FakeSocket.last.receive({ type: 'message', message: echo });
    expect(thread()?.outbox).toEqual([]);
    expect(ids()).toEqual([1]);

    reply.resolve({ status: 201, data: echo });
    await settle();
    expect(ids()).toEqual([1]);
  });
});

describe('dociąganie po przerwie w połączeniu', () => {
  beforeEach(async () => {
    saved = [message(1), message(2)];
    openThread(ROOM);
    await settle();
  });

  test('wiadomość z gniazda nie przesuwa kursora, więc pominięte zostają pobrane', async () => {
    await connect();
    expect(cursors()).toEqual([2]);

    // 3 i 4 przepadły bez połączenia, a 5 przyszła na żywo.
    saved = [message(1), message(2), message(3), message(4), message(5)];
    FakeSocket.last.receive({ type: 'message', message: message(5) });
    expect(ids()).toEqual([1, 2, 5]);

    await reconnect();
    expect(cursors()).toEqual([2, 2]);
    expect(ids()).toEqual([1, 2, 3, 4, 5]);

    // Dopiero odpowiedź REST przesuwa kursor.
    await reconnect();
    expect(cursors()).toEqual([2, 2, 5]);
  });

  test('potwierdzenie wysłanej wiadomości też nie przesuwa kursora', async () => {
    await connect();
    saved.push(message(3));
    sendMessage(ROOM, 'Cześć!');
    await settle();
    expect(ids()).toEqual([1, 2, 4]);

    await reconnect();
    expect(cursors()).toEqual([2, 2]);
    expect(ids()).toEqual([1, 2, 3, 4]);
  });
});

describe('połączenie i sesja', () => {
  test('token idzie w pierwszej ramce, a nie w adresie', async () => {
    await connect();
    expect(FakeSocket.last.url).toBe('ws://backend.test/api/chat/ws');
    expect(FakeSocket.last.sent.map((frame) => JSON.parse(frame))).toEqual([{ type: 'auth', token: 'access-1' }]);
  });

  test('kod 4401 odświeża sesję raz i łączy się z nowym tokenem', async () => {
    jest.useFakeTimers();
    onPost = () => ({ status: 200, data: { access_token: 'access-2', refresh_token: 'refresh-2' } });
    startChatConnection();

    FakeSocket.last.onclose?.({ code: 4401 });
    await jest.advanceTimersByTimeAsync(3_000);

    expect(posts().map((request) => request.path)).toEqual(['/api/auth/session_token']);
    expect(FakeSocket.all).toHaveLength(2);
    FakeSocket.last.onopen?.();
    expect(FakeSocket.last.sent).toEqual([JSON.stringify({ type: 'auth', token: 'access-2' })]);
  });

  test('wylogowanie czyści rozmowy i zdjęcia, a spóźniona odpowiedź niczego nie przywraca', async () => {
    openThread(ROOM);
    await settle();
    const reply = deferred<Reply>();
    onPost = () => reply.promise;
    sendMessage(ROOM, 'Cześć!');
    await settle();
    jest.mocked(Image.clearDiskCache).mockClear();

    await clearSession();
    reply.resolve({ status: 201, data: message(1, { is_mine: true }) });
    await settle();

    expect(getChatState().threads.size).toBe(0);
    expect(getChatState().conversations.size).toBe(0);
    expect(Image.clearDiskCache).toHaveBeenCalledTimes(1);
    expect(Image.clearMemoryCache).toHaveBeenCalled();
  });

  test('wiadomość następnej osoby nie czeka, aż poprzednia wyśle swoją', async () => {
    openThread(ROOM);
    await settle();
    const stuck = deferred<Reply>();
    onPost = ({ body }, save) => (field(body, 'body') === 'od Oli' ? stuck.promise : save());
    sendMessage(ROOM, 'od Oli');
    await settle();

    await clearSession();
    await storeSession({ access_token: 'jan-access', refresh_token: 'jan-refresh' });
    openThread(ROOM);
    await settle();
    sendMessage(ROOM, 'od Jana');
    await settle();
    expect(posts().map(({ body }) => field(body, 'body'))).toEqual(['od Oli', 'od Jana']);
    expect(thread()?.outbox).toEqual([]);
    stuck.resolve('offline');
  });
});
