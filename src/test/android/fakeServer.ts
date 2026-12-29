import axios, { AxiosError, AxiosHeaders, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';

import { API_URL, api } from '@/api/client';

export type FakeRequest = {
  method: string;
  /** Bez adresu serwera, np. "/api/user/me". */
  path: string;
  headers: AxiosHeaders;
  params: Record<string, unknown>;
  /** JSON już rozpakowany; FormData bez zmian. */
  body: any;
};

/** Odpowiedź serwera albo `offline` = brak sieci (zapytanie bez odpowiedzi). */
export type Reply = { status: number; data?: unknown; headers?: Record<string, string> } | 'offline';

function parseBody(data: unknown): unknown {
  if (typeof data !== 'string' || !data) return data;
  return JSON.parse(data);
}

/** Limit czasu z axiosa: aplikacja przestaje czekać, a serwer o tym nie wie i kończy swoje. */
async function withTimeout(reply: Reply | Promise<Reply>, config: InternalAxiosRequestConfig): Promise<Reply> {
  if (!config.timeout) return reply;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    const error = new AxiosError(`timeout of ${config.timeout}ms exceeded`, AxiosError.ECONNABORTED, config);
    timer = setTimeout(() => reject(error), config.timeout);
  });
  try {
    return await Promise.race([reply, timeout]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Podstawia „serwer” pod axios, więc interceptory i nagłówki z client.ts działają naprawdę, a żaden
 * test nie wychodzi do sieci. Zwraca listę zapytań w kolejności wysłania.
 */
export function startFakeServer(answer: (request: FakeRequest) => Reply | Promise<Reply>): FakeRequest[] {
  const requests: FakeRequest[] = [];

  const adapter = async (config: InternalAxiosRequestConfig): Promise<AxiosResponse> => {
    const request: FakeRequest = {
      method: (config.method ?? 'get').toUpperCase(),
      path: (config.url ?? '').replace(API_URL, ''),
      // Kopia: przy powtórzeniu axios zmienia ten sam obiekt.
      headers: new AxiosHeaders(config.headers),
      params: config.params ?? {},
      body: parseBody(config.data),
    };
    requests.push(request);
    // Pętla ponowień zawiesiłaby test bez żadnego komunikatu.
    if (requests.length > 50) throw new Error(`Za dużo zapytań, ostatnie: ${request.method} ${request.path}`);

    const reply = await withTimeout(answer(request), config);
    if (reply === 'offline') throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config);
    const response: AxiosResponse = {
      status: reply.status,
      statusText: '',
      data: reply.data,
      headers: new AxiosHeaders(reply.headers),
      config,
    };
    if (reply.status < 300) return response;
    throw new AxiosError(`HTTP ${reply.status}`, AxiosError.ERR_BAD_REQUEST, config, undefined, response);
  };

  // `api` ma własne ustawienia, a odświeżanie sesji idzie przez zwykły axios.
  api.defaults.adapter = adapter;
  axios.defaults.adapter = adapter;
  return requests;
}

/** Czeka, aż skończy się wszystko, co nie zależy od zegara. */
export const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** Odpowiedź, którą test wypuszcza w wybranym momencie. */
export function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
