import type { Message } from './chat';

export type ChatEvent =
  | { type: 'message'; message: Message }
  | { type: 'read'; conversation_id: string; by_me: boolean; last_read_id: number };

type Deps = {
  url: string;
  getToken: () => string | null;
  /** `false` = sesja wygasła (nie łączymy się ponownie). */
  refreshToken: () => Promise<boolean>;
  /** Połączono: trzeba dociągnąć przez REST to, co przyszło w międzyczasie. */
  onReady: () => void;
  onEvent: (event: ChatEvent) => void;
};

const CLOSE_UNAUTHORIZED = 4401;
const CLOSE_FORBIDDEN = 4403;
const MAX_DELAY_MS = 30_000;
const PING_INTERVAL_MS = 25_000;
/** Bez żadnej odpowiedzi przez tyle czasu od pinga (albo od połączenia) uznajemy gniazdo za martwe. */
const SILENCE_LIMIT_MS = 10_000;

/**
 * Jedno połączenie WebSocket na całą aplikację. Tylko odbiera: wiadomości wysyła REST, więc zerwanie
 * niczego nie gubi.
 */
export class ChatSocket {
  private ws: WebSocket | null = null;
  private retry = 0;
  private enabled = false;
  private reconnectTimer?: ReturnType<typeof setTimeout>;
  private pingTimer?: ReturnType<typeof setTimeout>;
  private silenceTimer?: ReturnType<typeof setTimeout>;
  /** Rośnie przy każdym start/stop; odświeżenie tokenu zaczęte wcześniej nie otworzy drugiego gniazda. */
  private run = 0;

  constructor(private readonly deps: Deps) {}

  start() {
    if (this.enabled) return;
    this.enabled = true;
    this.run += 1;
    this.retry = 0;
    this.connect();
  }

  stop() {
    this.enabled = false;
    this.run += 1;
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = undefined;
    this.drop();
  }

  /** Sieć działa (np. udało się coś wysłać): nie czekamy do końca opóźnienia. */
  wake() {
    if (!this.reconnectTimer) return;
    this.retry = 0;
    this.connect();
  }

  /** Porzuca gniazdo; jego późniejsze zdarzenia są ignorowane, bo `this.ws` to już nie ono. */
  private drop() {
    clearTimeout(this.pingTimer);
    clearTimeout(this.silenceTimer);
    const ws = this.ws;
    this.ws = null;
    ws?.close();
  }

  private connect() {
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = undefined;
    const token = this.deps.getToken();
    if (!this.enabled || !token) return;

    const ws = new WebSocket(this.deps.url);
    this.ws = ws;
    this.expectAnswer();
    ws.onopen = () => {
      if (this.ws === ws) ws.send(JSON.stringify({ type: 'auth', token }));
    };
    ws.onmessage = ({ data }) => {
      if (this.ws !== ws) return;
      clearTimeout(this.silenceTimer);
      this.schedulePing(ws);
      const event = parseEvent(data);
      if (event?.type === 'ready') {
        this.retry = 0;
        this.deps.onReady();
      } else if (event?.type === 'message' || event?.type === 'read') {
        this.deps.onEvent(event);
      }
    };
    ws.onclose = ({ code }) => {
      if (this.ws === ws) void this.handleClose(code, token);
    };
  }

  private async handleClose(code: number | undefined, usedToken: string) {
    this.drop();
    if (!this.enabled || code === CLOSE_FORBIDDEN) return;
    // Token mógł już zostać odnowiony przez zwykłe zapytanie; wtedy wystarczy się połączyć.
    if (code === CLOSE_UNAUTHORIZED && this.deps.getToken() === usedToken) {
      const { run } = this;
      // Błąd sieci to nie koniec sesji: próbujemy dalej.
      const ok = await this.deps.refreshToken().catch(() => true);
      if (!ok || run !== this.run) return;
    }
    this.scheduleReconnect();
  }

  private scheduleReconnect() {
    clearTimeout(this.reconnectTimer);
    const delay = Math.min(MAX_DELAY_MS, 1000 * 2 ** this.retry) + Math.random() * 1000;
    this.retry += 1;
    this.reconnectTimer = setTimeout(() => this.connect(), delay);
  }

  private schedulePing(ws: WebSocket) {
    clearTimeout(this.pingTimer);
    this.pingTimer = setTimeout(() => {
      if (this.ws !== ws || ws.readyState !== WebSocket.OPEN) return;
      // Dokładnie taki tekst rozpoznaje backend.
      ws.send('{"type":"ping"}');
      this.expectAnswer();
    }, PING_INTERVAL_MS);
  }

  /** Po utracie zasięgu system może nie zgłosić zamknięcia przez wiele minut. */
  private expectAnswer() {
    clearTimeout(this.silenceTimer);
    this.silenceTimer = setTimeout(() => {
      this.drop();
      if (this.enabled) this.scheduleReconnect();
    }, SILENCE_LIMIT_MS);
  }
}

function parseEvent(data: unknown): ChatEvent | { type: 'ready' } | { type: 'pong' } | null {
  if (typeof data !== 'string') return null;
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
}
