import {
  createListing,
  fetchCategories,
  fetchListings,
  getSearchErrorMessage,
  parseListingError,
  parseServerDate,
} from '@/api/listings';
import { formatPrice } from '@/components/listing/listingFormat';
import { getTranslate } from '@/i18n';

import { type FakeRequest, type Reply, startFakeServer } from '@/test/android/fakeServer';

const EMPTY_PAGE: Reply = { status: 200, data: { items: [], next_offset: null } };

/** Błąd, jaki dostaje ekran przy danej odpowiedzi serwera. */
async function errorFor(reply: Reply): Promise<unknown> {
  startFakeServer(() => reply);
  return fetchListings({}, 0).catch((error: unknown) => error);
}

const rejected = (detail: unknown, status = 422): Reply => ({ status, data: { detail } });

describe('cena i data na ekranie', () => {
  // Intl wstawia twarde spacje; dla porównania zamieniamy je na zwykłe.
  const shown = (price: number) => formatPrice(price, getTranslate()).replace(/\s/g, ' ');

  test.each([
    [0, '0,00 zł'],
    [35.5, '35,50 zł'],
    [19.99, '19,99 zł'],
    [12345.6, '12 345,60 zł'],
  ])('%d → %s', (price, expected) => {
    expect(shown(price)).toBe(expected);
  });

  test('data bez strefy z backendu jest w UTC', () => {
    expect(parseServerDate('2026-12-21T16:45:12.803123').toISOString()).toBe('2026-12-21T16:45:12.803Z');
    expect(parseServerDate('2026-12-21T16:45:12').toISOString()).toBe('2026-12-21T16:45:12.000Z');
    expect(parseServerDate('2026-12-21T16:45:12+01:00').toISOString()).toBe('2026-12-21T15:45:12.000Z');
  });
});

describe('GET /api/listing', () => {
  let requests: FakeRequest[];
  beforeEach(() => {
    requests = startFakeServer(() => EMPTY_PAGE);
  });
  /** To, co axios naprawdę wyśle: bez parametrów `undefined`. */
  const sentParams = () => JSON.parse(JSON.stringify(requests[0].params));

  test('bez kryteriów wysyła tylko stronicowanie', async () => {
    await fetchListings({ q: '', priceMin: '', filters: {}, favorites: false }, 40);
    expect(sentParams()).toEqual({ limit: 20, offset: 40 });
  });

  test('wysyła ceny z kropką, sortowanie i filtry jako JSON', async () => {
    await fetchListings(
      {
        q: 'buty',
        categoryId: 21,
        priceMin: '0',
        priceMax: '35.50',
        sort: 'price_asc',
        filters: { 1: ['nowy'], 2: { min: 0 }, 3: false },
      },
      0,
    );
    const { filters, ...rest } = sentParams();
    expect(rest).toEqual({
      q: 'buty', category_id: 21, price_min: '0', price_max: '35.50', sort: 'price_asc', limit: 20, offset: 0,
    });
    // `false` i granica 0 to też warunki, nie „brak filtra”.
    expect(JSON.parse(filters)).toEqual({ 1: ['nowy'], 2: { min: 0 }, 3: false });
  });

  test('pomija puste warunki, które backend odrzuciłby z 422', async () => {
    await fetchListings({ filters: { 1: [], 2: {}, 3: true } }, 0);
    expect(JSON.parse(sentParams().filters)).toEqual({ 3: true });
  });
});

test('nowe ogłoszenie idzie jako multipart, z ceną z kropką i tylko z ustawionymi filtrami', async () => {
  const requests = startFakeServer(() => ({ status: 201, data: { id: 'x' } }));
  const listing = { name: 'Buty', price: '35.50', categoryId: 21, imageUris: ['file:///1.jpg', 'file:///2.jpg'] };

  await createListing({ ...listing, filters: { 2: 42 } });
  await createListing({ ...listing, filters: {} });

  const [withFilters, without] = requests.map((request) => request.body as FormData);
  expect(withFilters.get('price')).toBe('35.50');
  expect(withFilters.get('category_id')).toBe('21');
  expect(withFilters.get('filters')).toBe('{"2":42}');
  expect(withFilters.getAll('images')).toHaveLength(2);
  expect(without.has('filters')).toBe(false);
  expect(without.has('description')).toBe(false);
});

describe('błędy wyszukiwania', () => {
  test('422 jako lista: własny tekst dla pola, bez powtórzeń', async () => {
    const error = await errorFor(
      rejected([{ loc: ['query', 'price_min'] }, { loc: ['query', 'price_min'] }, { loc: ['query', 'inne'] }]),
    );
    expect(getSearchErrorMessage(error, 'Błąd')).toBe('Popraw cenę minimalną.\nPopraw kryteria wyszukiwania.');
  });

  test('422 z kodem: tekst z serwera, a nieaktualne drzewo kategorii pobiera się od nowa', async () => {
    let downloads = 0;
    const startCategories = () => startFakeServer(() => ({ status: 200, data: [{ id: (downloads += 1) }] }));
    startCategories();
    await fetchCategories({ force: true });
    await fetchCategories();
    expect(downloads).toBe(1);

    const error = await errorFor(rejected({ code: 'FILTER_NOT_FOUND', message: 'Nie ma takiego filtra.' }));
    expect(getSearchErrorMessage(error, 'Błąd')).toBe('Nie ma takiego filtra.');

    startCategories();
    await fetchCategories();
    expect(downloads).toBe(2);
  });

  test('brak sieci', async () => {
    expect(getSearchErrorMessage(await errorFor('offline'), 'Błąd')).toBe('Brak połączenia z serwerem. Spróbuj ponownie.');
  });
});

test('drzewo kategorii jest pamiętane przez 60 sekund, a nieudane pobranie wcale', async () => {
  const now = jest.spyOn(Date, 'now').mockReturnValue(1_000_000);
  const failed = startFakeServer(() => 'offline');
  await expect(fetchCategories({ force: true })).rejects.toThrow();
  expect(failed).toHaveLength(1);

  const requests = startFakeServer(() => ({ status: 200, data: [] }));
  await Promise.all([fetchCategories(), fetchCategories()]);
  now.mockReturnValue(1_059_000);
  await fetchCategories();
  expect(requests).toHaveLength(1);

  now.mockReturnValue(1_061_000);
  await fetchCategories();
  expect(requests).toHaveLength(2);
  now.mockRestore();
});

describe('błędy dodawania przy polach formularza', () => {
  const parse = async (reply: Reply) => parseListingError(await errorFor(reply), 'Nie udało się');

  test('zła cena', async () => {
    const { fields, general } = await parse(rejected([{ loc: ['body', 'price'], msg: 'Input should be…' }]));
    expect(fields).toEqual({ price: 'Podaj poprawną cenę (liczba ≥ 0, maks. 2 miejsca po przecinku)' });
    expect(general).toBeUndefined();
  });

  test('zła wartość filtra trafia do filtra i każe pobrać kategorie', async () => {
    const detail = { code: 'INVALID_FILTER_VALUE', message: 'Zły rozmiar.', filter_id: 2 };
    expect(await parse(rejected(detail))).toEqual({
      fields: { 'filter:2': 'Zły rozmiar.' }, general: 'Zły rozmiar.', reloadCategories: true,
    });
  });

  test('za duże zdjęcie wskazuje, które', async () => {
    const detail = { code: 'IMAGE_TOO_LARGE', message: 'Za duże.', index: 1 };
    expect(await parse(rejected(detail, 413))).toEqual({ fields: { 'image:1': 'Za duże.' } });
  });

  test('brak sieci i nieznany błąd', async () => {
    expect(await parse('offline')).toEqual({ fields: {}, general: 'Brak połączenia z serwerem. Spróbuj ponownie.' });
    expect(await parse({ status: 502, data: '' })).toEqual({ fields: {}, general: 'Nie udało się (HTTP 502).' });
  });
});
