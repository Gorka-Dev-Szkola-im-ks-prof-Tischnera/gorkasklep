import type { Category } from '@/api/listings';

export const CONDITION = { id: 1, name: 'Stan', definition: { type: 'select' as const, options: ['nowy', 'używany'] } };
export const SIZE = { id: 2, name: 'Rozmiar', definition: { type: 'range' as const, min: 20, max: 50, unit: 'EU' } };
export const DELIVERY = { id: 3, name: 'Wysyłka', definition: { type: 'boolean' as const } };
/** Typ, którego ta wersja aplikacji jeszcze nie zna. */
const FUTURE = { id: 4, name: 'Kolor', definition: { type: 'color' } as never };

export const BOOKS = 10;
export const CLOTHES = 20;
export const SHOES = 21;
export const SHIRTS = 22;

const category = (id: number, name: string, patch: Partial<Category> = {}): Category => ({
  id,
  name,
  selectable: true,
  filters: [],
  children: [],
  ...patch,
});

/** Książki oraz Ubrania → Buty, Koszulki. Ogłoszenie można dodać tylko w kategorii bez podkategorii. */
export const categories: Category[] = [
  category(BOOKS, 'Książki', { filters: [CONDITION] }),
  category(CLOTHES, 'Ubrania', {
    selectable: false,
    filters: [CONDITION],
    children: [
      category(SHOES, 'Buty', { filters: [CONDITION, SIZE, DELIVERY, FUTURE] }),
      category(SHIRTS, 'Koszulki', { filters: [CONDITION] }),
    ],
  }),
];
