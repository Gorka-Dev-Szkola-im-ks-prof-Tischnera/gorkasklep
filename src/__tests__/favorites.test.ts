import Toast from 'react-native-toast-message';

import { clearSession, storeSession } from '@/api/client';
import { getFavorites, getFavoritesVersion, setFavorite, syncFavorites, waitForFavorites } from '@/api/favorites';
import { deferred, flush, on, requests, resetServer } from '@/test/server';

const PUT = 'PUT /api/listing/1/favorite';
const DELETE = 'DELETE /api/listing/1/favorite';
const ok = { status: 204 };

beforeEach(async () => {
  jest.clearAllMocks();
  resetServer();
  await storeSession({ access_token: 'a', refresh_token: 'r' });
});
afterEach(clearSession);

test('serduszko zmienia się od razu, przed odpowiedzią serwera', async () => {
  on(PUT, () => ok);
  setFavorite('1', true);
  expect(getFavorites().get('1')).toBe(true);
  await waitForFavorites();
  expect(getFavorites().get('1')).toBe(true);
});

test('błąd cofa zmianę i pokazuje jeden komunikat', async () => {
  on(PUT, () => ({ status: 404, data: { detail: { code: 'LISTING_NOT_FOUND' } } }));
  setFavorite('1', true);
  await waitForFavorites();
  expect(getFavorites().get('1')).toBe(false);
  expect(Toast.show).toHaveBeenCalledTimes(1);
  expect(Toast.show).toHaveBeenCalledWith(expect.objectContaining({ text2: 'Ogłoszenie nie jest już dostępne.' }));
});

test('szybkie dotknięcia idą po kolei i wygrywa ostatnie', async () => {
  const gate = deferred();
  on(PUT, async () => {
    await gate.promise;
    return ok;
  });
  on(DELETE, () => ok);
  setFavorite('1', true);
  setFavorite('1', false);
  await flush();
  expect(requests.map((request) => request.method)).toEqual(['PUT']);
  gate.resolve();
  await waitForFavorites();
  expect(requests.map((request) => request.method)).toEqual(['PUT', 'DELETE']);
  expect(getFavorites().get('1')).toBe(false);
});

test('spóźniona odpowiedź listy nie nadpisuje nowszego wyboru', async () => {
  on(PUT, () => ok);
  const before = getFavoritesVersion();
  setFavorite('1', true);
  await waitForFavorites();
  syncFavorites([{ id: '1', is_favorite: false }], before);
  expect(getFavorites().get('1')).toBe(true);
  syncFavorites([{ id: '1', is_favorite: false }], getFavoritesVersion());
  expect(getFavorites().get('1')).toBe(false);
});

test('wylogowanie czyści polubienia', async () => {
  syncFavorites([{ id: '1', is_favorite: true }], getFavoritesVersion());
  await clearSession();
  expect(getFavorites().size).toBe(0);
});
