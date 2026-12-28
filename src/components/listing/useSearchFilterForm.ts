import { useState } from 'react';

import {
  supportedFilters,
  type Category,
  type CategoryFilter,
  type FilterCondition,
  type ListingSort,
} from '@/api/listings';
import type { SearchCriteria } from '@/hooks/useSearchCriteria';
import { translate, useT, type Translate } from '@/i18n';
import type { MinMaxInput, SearchFilterInput } from './SearchFilterField';
import { findPath, formatNumberInput, normalizeNumber, NUMBER_PATTERN, resolvePath } from './useListingForm';

// Backend przyjmuje cenę do 10 cyfr przed kropką i 2 po niej.
const PRICE_PATTERN = /^\d{1,10}(\.\d{1,2})?$/;

function toInput(condition: FilterCondition, t: Translate): SearchFilterInput {
  if (typeof condition === 'boolean' || Array.isArray(condition)) return condition;
  return {
    min: condition.min === undefined ? '' : formatNumberInput(condition.min, t),
    max: condition.max === undefined ? '' : formatNumberInput(condition.max, t),
  };
}

/** Granice w formacie API (kropka) albo komunikat błędu. Puste pole = brak granicy. */
function parseMinMax(
  input: MinMaxInput,
  pattern: RegExp,
  invalidMessage: string,
): { min: string; max: string } | { error: string } {
  const min = normalizeNumber(input.min);
  const max = normalizeNumber(input.max);
  if ((min && !pattern.test(min)) || (max && !pattern.test(max))) return { error: invalidMessage };
  if (min && max && Number(min) > Number(max)) {
    return { error: translate('search.minOverMax') };
  }
  return { min, max };
}

/** Warunek w formacie API, `undefined` (filtr nieustawiony) albo komunikat błędu. */
function toCondition(
  { definition }: CategoryFilter,
  value: SearchFilterInput | undefined,
): { condition?: FilterCondition } | { error: string } {
  if (value === undefined) return {};
  if (definition.type === 'boolean') return typeof value === 'boolean' ? { condition: value } : {};
  if (definition.type === 'select') {
    // Opcje, których już nie ma w definicji, backend by odrzucił.
    const options = Array.isArray(value) ? value.filter((option) => definition.options.includes(option)) : [];
    return options.length > 0 ? { condition: options } : {};
  }
  if (typeof value === 'boolean' || Array.isArray(value)) return {};
  const range = parseMinMax(value, NUMBER_PATTERN, translate('form.numberRequired'));
  if ('error' in range) return range;
  if (!range.min && !range.max) return {};
  return {
    condition: {
      ...(range.min ? { min: Number(range.min) } : {}),
      ...(range.max ? { max: Number(range.max) } : {}),
    },
  };
}

/** Szkic kryteriów w panelu filtrów; do wyników trafia dopiero przez `validate()`. */
export function useSearchFilterForm(categories: Category[], initial: SearchCriteria) {
  const t = useT();
  const [sort, setSort] = useState<ListingSort>(initial.sort ?? 'newest');
  const [path, setPath] = useState<number[]>(() =>
    initial.categoryId === undefined ? [] : findPath(categories, initial.categoryId),
  );
  const [price, setPriceState] = useState<MinMaxInput>(() => ({
    min: formatNumberInput(initial.priceMin ?? '', t),
    max: formatNumberInput(initial.priceMax ?? '', t),
  }));
  const [filterValues, setFilterValues] = useState<Record<number, SearchFilterInput>>(() =>
    Object.fromEntries(Object.entries(initial.filters ?? {}).map(([id, condition]) => [id, toInput(condition, t)])),
  );
  /** Klucze: `price` i `filter:<id>`. */
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Inaczej niż przy dodawaniu, szukać można też w kategorii, która ma podkategorie.
  const nodes = resolvePath(categories, path);
  const category = nodes.at(-1);
  const filters = category ? supportedFilters(category) : [];
  const levels: { parent?: Category; options: Category[] }[] = [{ options: categories }];
  for (const node of nodes) {
    if (node.children.length > 0) levels.push({ parent: node, options: node.children });
  }

  const clearError = (key: string) => {
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([name]) => name !== key)));
  };

  const setPrice = (value: MinMaxInput) => {
    setPriceState(value);
    clearError('price');
  };

  /** `undefined` = wszystko na tym poziomie. Zostają tylko filtry, które nowa kategoria też ma. */
  const selectCategory = (level: number, id: number | undefined) => {
    const nextPath = id === undefined ? path.slice(0, level) : [...path.slice(0, level), id];
    setPath(nextPath);
    const next = resolvePath(categories, nextPath).at(-1);
    const allowed = new Set((next ? supportedFilters(next) : []).map((filter) => filter.id));
    setFilterValues((current) =>
      Object.fromEntries(Object.entries(current).filter(([filterId]) => allowed.has(Number(filterId)))),
    );
  };

  const setFilter = (id: number, value: SearchFilterInput | undefined) => {
    setFilterValues((current) => {
      const { [id]: _previous, ...rest } = current;
      return value === undefined ? rest : { ...rest, [id]: value };
    });
    clearError(`filter:${id}`);
  };

  /** Sprawdza pola i zwraca kryteria bez pustych warunków albo null (błędy są przy polach). */
  const validate = (): SearchCriteria | null => {
    const found: Record<string, string> = {};
    const criteria: SearchCriteria = { sort, categoryId: category?.id };

    const parsedPrice = parseMinMax(price, PRICE_PATTERN, t('search.amountExample'));
    if ('error' in parsedPrice) {
      found.price = parsedPrice.error;
    } else {
      criteria.priceMin = parsedPrice.min || undefined;
      criteria.priceMax = parsedPrice.max || undefined;
    }

    const conditions: Record<number, FilterCondition> = {};
    for (const filter of filters) {
      const result = toCondition(filter, filterValues[filter.id]);
      if ('error' in result) found[`filter:${filter.id}`] = result.error;
      else if (result.condition !== undefined) conditions[filter.id] = result.condition;
    }
    if (Object.keys(conditions).length > 0) criteria.filters = conditions;

    setErrors(found);
    return Object.keys(found).length > 0 ? null : criteria;
  };

  return {
    sort, setSort,
    price, setPrice,
    nodes, levels, selectCategory,
    filters, filterValues, setFilter,
    errors, validate,
  };
}
