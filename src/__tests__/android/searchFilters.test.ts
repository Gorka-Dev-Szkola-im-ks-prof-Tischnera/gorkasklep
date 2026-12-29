import { act, renderHook } from '@testing-library/react-native';

import { clearSession, setAuthStatus } from '@/api/client';
import { useSearchFilterForm } from '@/components/listing/useSearchFilterForm';
import {
  clearSearchFilters,
  countActiveFilters,
  EMPTY_CRITERIA,
  type SearchCriteria,
  setSearchCriteria,
  useSearchCriteria,
} from '@/hooks/useSearchCriteria';

import { categories, CLOTHES, CONDITION, DELIVERY, SHIRTS, SHOES, SIZE } from '@/test/android/categories';

async function openPanel(initial: SearchCriteria = EMPTY_CRITERIA) {
  const { result } = await renderHook(() => useSearchFilterForm(categories, initial));
  return {
    get form() {
      return result.current;
    },
    async validate() {
      let criteria: SearchCriteria | null = null;
      await act(async () => {
        criteria = result.current.validate();
      });
      return criteria as SearchCriteria | null;
    },
  };
}

describe('zakres cen', () => {
  test.each([
    [{ min: '', max: '' }, undefined, undefined],
    [{ min: '10', max: '' }, '10', undefined],
    [{ min: '', max: '35,50' }, undefined, '35.50'],
    [{ min: '0', max: '0' }, '0', '0'],
    [{ min: '9,99', max: '10' }, '9.99', '10'],
  ])('%j', async (price, priceMin, priceMax) => {
    const panel = await openPanel();
    await act(async () => panel.form.setPrice(price));
    expect(await panel.validate()).toEqual({ sort: 'newest', categoryId: undefined, priceMin, priceMax });
  });

  test.each([
    [{ min: '100', max: '20' }, 'Wartość „Od” nie może być większa niż „Do”'],
    [{ min: 'dużo', max: '' }, 'Podaj kwotę, np. 35 albo 35,50'],
    [{ min: '', max: '-1' }, 'Podaj kwotę, np. 35 albo 35,50'],
    [{ min: '', max: '1,999' }, 'Podaj kwotę, np. 35 albo 35,50'],
    // Backend przyjmuje najwyżej 10 cyfr przed przecinkiem.
    [{ min: '12345678901', max: '' }, 'Podaj kwotę, np. 35 albo 35,50'],
  ])('%j pokazuje błąd', async (price, error) => {
    const panel = await openPanel();
    await act(async () => panel.form.setPrice(price));
    expect(await panel.validate()).toBeNull();
    expect(panel.form.errors).toEqual({ price: error });
  });
});

describe('filtry kategorii', () => {
  test('panel otwarty z kryteriami oddaje te same kryteria', async () => {
    const criteria: SearchCriteria = {
      sort: 'price_desc',
      categoryId: SHOES,
      priceMin: '10.50',
      priceMax: '200',
      filters: { [CONDITION.id]: ['nowy'], [SIZE.id]: { min: 38.5, max: 42 }, [DELIVERY.id]: false },
    };
    const panel = await openPanel(criteria);
    expect(panel.form.price).toEqual({ min: '10,50', max: '200' });
    expect(panel.form.filterValues[SIZE.id]).toEqual({ min: '38,5', max: '42' });
    expect(await panel.validate()).toEqual(criteria);
  });

  test('pomija puste zakresy i opcje, których już nie ma', async () => {
    const panel = await openPanel({ categoryId: SHOES, filters: { [CONDITION.id]: ['zniszczony'] } });
    await act(async () => panel.form.setFilter(SIZE.id, { min: '', max: '' }));
    expect(await panel.validate()).not.toHaveProperty('filters');
  });

  test('zero to też granica', async () => {
    const panel = await openPanel({ categoryId: SHOES });
    await act(async () => panel.form.setFilter(SIZE.id, { min: '0', max: '' }));
    expect((await panel.validate())?.filters).toEqual({ [SIZE.id]: { min: 0 } });
  });

  test('odwrócony zakres pokazuje błąd przy tym filtrze', async () => {
    const panel = await openPanel({ categoryId: SHOES });
    await act(async () => panel.form.setFilter(SIZE.id, { min: '9', max: '10' }));
    expect(await panel.validate()).not.toBeNull();
    await act(async () => panel.form.setFilter(SIZE.id, { min: '45', max: '40' }));
    expect(await panel.validate()).toBeNull();
    expect(Object.keys(panel.form.errors)).toEqual([`filter:${SIZE.id}`]);
  });

  test('szukać można też w kategorii z podkategoriami, a zmiana kategorii usuwa obce filtry', async () => {
    const panel = await openPanel({
      categoryId: SHOES,
      filters: { [CONDITION.id]: ['nowy'], [SIZE.id]: { min: 40 } },
    });
    await act(async () => panel.form.selectCategory(1, SHIRTS));
    expect(await panel.validate()).toMatchObject({ categoryId: SHIRTS, filters: { [CONDITION.id]: ['nowy'] } });

    await act(async () => panel.form.selectCategory(1, undefined));
    expect(await panel.validate()).toMatchObject({ categoryId: CLOTHES });

    await act(async () => panel.form.selectCategory(0, undefined));
    expect(await panel.validate()).toEqual({ sort: 'newest', categoryId: undefined });
  });
});

describe('wspólne kryteria wyszukiwania', () => {
  const criteria: SearchCriteria = { sort: 'price_asc', categoryId: SHOES, priceMin: '10', filters: { 1: ['nowy'] } };

  beforeEach(() => setAuthStatus('signedIn'));

  test('„Wyczyść filtry” zostawia sortowanie, a wylogowanie czyści wszystko', async () => {
    const { result } = await renderHook(() => useSearchCriteria());
    await act(async () => setSearchCriteria(criteria));
    expect(result.current).toBe(criteria);

    await act(async () => clearSearchFilters());
    expect(result.current).toEqual({ sort: 'price_asc' });

    await act(async () => setSearchCriteria(criteria));
    await act(async () => clearSession());
    expect(result.current).toEqual({});
  });

  test.each<[SearchCriteria, number]>([
    [{}, 0],
    [{ sort: 'price_asc' }, 0],
    [{ priceMin: '1', priceMax: '2' }, 1],
    [{ priceMax: '2' }, 1],
    [{ categoryId: 1, priceMin: '1', filters: { 1: ['a', 'b'], 2: { min: 1 } } }, 4],
  ])('licznik dla %j to %d', (value, count) => {
    expect(countActiveFilters(value)).toBe(count);
  });
});
