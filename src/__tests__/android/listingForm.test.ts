import { act, renderHook } from '@testing-library/react-native';

import type { Category } from '@/api/listings';
import {
  findPath,
  formatNumberInput,
  type ListingFormInitial,
  normalizeNumber,
  resolvePath,
  useListingForm,
} from '@/components/listing/useListingForm';
import { getTranslate } from '@/i18n';

import { BOOKS, categories, CLOTHES, CONDITION, DELIVERY, SHIRTS, SHOES, SIZE } from '@/test/android/categories';

const VALID: ListingFormInitial = { name: 'Buty', price: '35,50', description: '', categoryId: SHOES, filters: {} };

async function openForm(initial: Partial<ListingFormInitial> = {}) {
  const { result } = await renderHook(() => useListingForm(categories, { ...VALID, ...initial }));
  return {
    get form() {
      return result.current;
    },
    async validate() {
      let values: ReturnType<typeof result.current.validate> = null;
      await act(async () => {
        values = result.current.validate();
      });
      return values as ReturnType<typeof result.current.validate>;
    },
  };
}

describe('liczby z pola tekstowego', () => {
  test('przecinek ↔ kropka', () => {
    expect(normalizeNumber(' 35,50 ')).toBe('35.50');
    expect(formatNumberInput(12.99, getTranslate())).toBe('12,99');
    expect(formatNumberInput(35, getTranslate())).toBe('35');
  });
});

describe('cena przy dodawaniu', () => {
  test.each([
    ['35', '35'],
    ['35,5', '35.5'],
    ['35,50', '35.50'],
    ['35.50', '35.50'],
    [' 0 ', '0'],
  ])('„%s” wysyła %s', async (typed, sent) => {
    const screen = await openForm({ price: typed });
    expect((await screen.validate())?.price).toBe(sent);
    expect(screen.form.errors).toEqual({});
  });

  test.each(['', ' ', '-5', '35,505', '35,', ',50', '1 200', '1.200,50', '1e3', '35 zł', 'NaN'])(
    '„%s” pokazuje błąd i niczego nie wysyła',
    async (typed) => {
      const screen = await openForm({ price: typed });
      expect(await screen.validate()).toBeNull();
      expect(Object.keys(screen.form.errors)).toEqual(['price']);
      expect(screen.form.generalError).toBe('Popraw zaznaczone pola.');

      await act(async () => screen.form.setPrice('35'));
      expect(screen.form.errors).toEqual({});
    },
  );
});

describe('kategoria i filtry przy dodawaniu', () => {
  test('kategorii z podkategoriami nie można wybrać', async () => {
    const screen = await openForm({ categoryId: CLOTHES });
    expect(await screen.validate()).toBeNull();
    expect(screen.form.errors).toEqual({ category: 'Wybierz podkategorię' });
  });

  test('wysyła tylko ustawione filtry, a zakres jako liczbę', async () => {
    const screen = await openForm({ filters: { [SIZE.id]: '42,5', [DELIVERY.id]: false } });
    expect(await screen.validate()).toEqual({
      name: 'Buty', price: '35.50', categoryId: SHOES, description: undefined, filters: { [SIZE.id]: 42.5, [DELIVERY.id]: false },
    });
  });

  test('filtr nieznanego typu jest pomijany', async () => {
    const screen = await openForm();
    expect(screen.form.filters.map((filter) => filter.name)).toEqual(['Stan', 'Rozmiar', 'Wysyłka']);
  });

  test.each([
    ['19', 'Od 20 do 50 EU'],
    ['51', 'Od 20 do 50 EU'],
    ['duży', 'Podaj liczbę'],
  ])('rozmiar „%s” poza zakresem', async (typed, error) => {
    const screen = await openForm({ filters: { [SIZE.id]: typed } });
    expect(await screen.validate()).toBeNull();
    expect(screen.form.errors).toEqual({ [`filter:${SIZE.id}`]: error });
  });

  test('zmiana kategorii zostawia tylko filtry, które nowa też ma', async () => {
    const screen = await openForm({ filters: { [CONDITION.id]: 'nowy', [SIZE.id]: '42' } });
    await act(async () => screen.form.selectCategory(1, SHIRTS));
    expect(screen.form.leaf?.id).toBe(SHIRTS);
    expect(screen.form.filterValues).toEqual({ [CONDITION.id]: 'nowy' });
  });

  test('nowe drzewo kategorii usuwa tylko wartości, które już nie pasują', async () => {
    const screen = await openForm({ filters: { [CONDITION.id]: 'używany', [SIZE.id]: '42', [DELIVERY.id]: true } });
    // Buty przeniesione na najwyższy poziom, bez opcji „używany” i bez wysyłki.
    const shoes: Category = {
      id: SHOES,
      name: 'Buty',
      selectable: true,
      children: [],
      filters: [{ ...CONDITION, definition: { type: 'select', options: ['nowy'] } }, SIZE],
    };
    await act(async () => screen.form.syncCategories([shoes]));
    expect(screen.form.filterValues).toEqual({ [SIZE.id]: '42' });
    expect(screen.form.name).toBe('Buty');
  });

  test('błąd serwera dla filtra, którego już nie widać, trafia pod formularz', async () => {
    const screen = await openForm();
    await act(async () => screen.form.showServerError({ fields: { price: 'Zła cena', 'filter:99': 'Zły filtr' } }));
    expect(screen.form.errors).toEqual({ price: 'Zła cena' });
    expect(screen.form.generalError).toBe('Zły filtr');
  });
});

test('ścieżka w drzewie kategorii', () => {
  expect(findPath(categories, SHOES)).toEqual([CLOTHES, SHOES]);
  expect(findPath(categories, 999)).toEqual([]);
  expect(resolvePath(categories, [CLOTHES, BOOKS]).map((node) => node.id)).toEqual([CLOTHES]);
});
