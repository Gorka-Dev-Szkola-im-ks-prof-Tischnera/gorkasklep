import { getErrorMessage } from '@/api/client';
import { getSendErrorMessage } from '@/api/chat';
import { fetchListings, getSearchErrorMessage, mediaUrl, parseListingError, parseServerDate } from '@/api/listings';
import { displayName, formatPrice, rangeHint } from '@/components/listing/listingFormat';
import { getTranslate } from '@/i18n';
import { httpError, on, requests, resetServer } from '@/test/server';

beforeEach(resetServer);

describe('błędy formularza ogłoszenia', () => {
  test('walidacja FastAPI trafia do właściwych pól, po polsku', () => {
    const error = httpError(422, { detail: [{ loc: ['body', 'price'], msg: 'bad' }, { loc: ['body', 'name'], msg: 'bad' }] });
    const { fields, general } = parseListingError(error, 'Błąd');
    expect(Object.keys(fields).sort()).toEqual(['name', 'price']);
    expect(fields.name).toContain('Nazwa');
    expect(general).toBeUndefined();
  });

  test('nieaktualna kategoria każe pobrać drzewo od nowa', () => {
    const detail = { code: 'INVALID_FILTER_VALUE', message: 'Zła wartość', filter_id: 7 };
    expect(parseListingError(httpError(422, { detail }), 'Błąd')).toEqual({
      fields: { 'filter:7': 'Zła wartość' },
      general: 'Zła wartość',
      reloadCategories: true,
    });
  });

  test('błąd zdjęcia wskazuje konkretne zdjęcie', () => {
    const detail = { code: 'INVALID_IMAGE', message: 'Złe zdjęcie', index: 2 };
    expect(parseListingError(httpError(422, { detail }), 'Błąd').fields).toEqual({ 'image:2': 'Złe zdjęcie' });
  });

  test('brak sieci', () => {
    expect(parseListingError(httpError(), 'Błąd').general).toContain('Brak połączenia');
  });
});

test('komunikaty błędów: tekst z serwera, obiekt z kodem i brak treści', () => {
  expect(getErrorMessage(httpError(400, { detail: 'Zajęte' }), 'Błąd')).toBe('Zajęte');
  expect(getErrorMessage(httpError(409, { detail: { code: 'X', message: 'Opis' } }), 'Błąd')).toBe('Opis');
  expect(getErrorMessage(httpError(500, null), 'Błąd')).toBe('Błąd (HTTP 500).');
});

test('błąd wyszukiwania obsługuje obie postacie 422', () => {
  const list = { detail: [{ loc: ['query', 'price_min'], msg: 'bad' }] };
  expect(getSearchErrorMessage(httpError(422, list), 'Błąd')).toBe('Popraw cenę minimalną.');
  const object = { detail: { code: 'CATEGORY_NOT_FOUND', message: 'Nie ma kategorii' } };
  expect(getSearchErrorMessage(httpError(422, object), 'Błąd')).toBe('Nie ma kategorii');
});

test('limit wiadomości pokazuje, ile trzeba czekać', () => {
  const error = httpError(429, { detail: 'Za dużo wiadomości' }, { 'retry-after': '120' });
  expect(getSendErrorMessage(error)).toBe('Za dużo wiadomości (za 2 min)');
});

test('wyszukiwanie nie wysyła pustych filtrów, ale wysyła `false`', async () => {
  on('GET /api/listing', () => ({ status: 200, data: { items: [], next_offset: null } }));
  await fetchListings({ q: '', filters: { 1: [], 2: {}, 3: false, 4: { min: 0 } } }, 20);
  const params = requests[0].params as Record<string, unknown>;
  expect(JSON.parse(params.filters as string)).toEqual({ 3: false, 4: { min: 0 } });
  expect(params.q).toBeUndefined();
  expect(params.offset).toBe(20);
});

test('data z serwera bez strefy to UTC', () => {
  expect(parseServerDate('2026-12-21T16:45:12.803000').toISOString()).toBe('2026-12-21T16:45:12.803Z');
  expect(parseServerDate('2026-12-21T16:45:12+01:00').toISOString()).toBe('2026-12-21T15:45:12.000Z');
});

test('adresy zdjęć i teksty', () => {
  const t = getTranslate();
  expect(mediaUrl('/media/a.jpg')).toBe('http://backend.test/media/a.jpg');
  expect(mediaUrl('https://cdn.test/a.jpg')).toBe('https://cdn.test/a.jpg');
  expect(formatPrice(50, t).replace(/\s/g, ' ')).toBe('50 zł');
  expect(formatPrice(25.5, t).replace(/\s/g, ' ')).toBe('25,50 zł');
  expect(displayName(null, t)).toBe('Użytkownik');
  expect(rangeHint(t, 0, 50, 'EU')).toBe('Od 0 do 50 EU');
});
