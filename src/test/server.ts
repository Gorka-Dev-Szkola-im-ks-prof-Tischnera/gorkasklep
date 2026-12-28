import axios, { AxiosError, AxiosHeaders, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';

import { api } from '@/api/client';

export type FakeRequest = { method: string; path: string; params: unknown; body: unknown; headers: AxiosHeaders };
type Reply = { status: number; data?: unknown; headers?: Record<string, string> };
type Handler = (request: FakeRequest) => Reply | 'offline' | Promise<Reply | 'offline'>;

const handlers = new Map<string, Handler>();
export const requests: FakeRequest[] = [];

function parseBody(data: unknown) {
  if (typeof data !== 'string' || !data) return data;
  try {
    return JSON.parse(data);
  } catch {
    return data;
  }
}

// Zastępuje samą warstwę sieci, więc interceptory z client.ts działają tak jak w aplikacji.
async function adapter(config: InternalAxiosRequestConfig): Promise<AxiosResponse> {
  const request: FakeRequest = {
    method: (config.method ?? 'get').toUpperCase(),
    path: (config.url ?? '').replace('http://backend.test', ''),
    params: config.params,
    body: parseBody(config.data),
    headers: AxiosHeaders.from(config.headers),
  };
  requests.push(request);
  const handler = handlers.get(`${request.method} ${request.path}`);
  if (!handler) throw new Error(`Test nie obsługuje zapytania ${request.method} ${request.path}`);
  const reply = await handler(request);
  if (reply === 'offline') throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config);
  const response = {
    status: reply.status,
    statusText: '',
    data: reply.data,
    headers: reply.headers ?? {},
    config,
  } as AxiosResponse;
  if (reply.status >= 200 && reply.status < 300) return response;
  throw new AxiosError(`HTTP ${reply.status}`, undefined, config, undefined, response);
}

/** Odpowiedź na zapytanie, np. `on('GET /api/user/me', () => ({ status: 200 }))`. */
export const on = (route: string, handler: Handler) => void handlers.set(route, handler);

export const requestsTo = (route: string) => requests.filter(({ method, path }) => `${method} ${path}` === route);

export function resetServer() {
  handlers.clear();
  requests.length = 0;
  api.defaults.adapter = adapter;
  axios.defaults.adapter = adapter;
}

/** Obietnica rozwiązywana ręcznie: pozwala zatrzymać odpowiedź serwera w wybranym momencie. */
export function deferred<T = void>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

/** Daje dokończyć się obietnicom uruchomionym w tle. */
export const flush = () => new Promise<void>((resolve) => setImmediate(resolve));

/** Błąd axiosa taki, jaki dostaje kod aplikacji; bez `status` = brak połączenia. */
export function httpError(status?: number, data?: unknown, headers: Record<string, string> = {}) {
  const response = status === undefined ? undefined : ({ status, data, headers } as unknown as AxiosResponse);
  return new AxiosError('błąd', undefined, undefined, undefined, response);
}
