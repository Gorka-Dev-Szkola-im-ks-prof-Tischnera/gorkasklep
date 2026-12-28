import { useState } from 'react';
import {
  supportedFilters,
  type Category,
  type CategoryFilter,
  type FilterValue,
  type ListingError,
} from '@/api/listings';
import { getTranslate, translate, useT, type Translate } from '@/i18n';
import type { FilterInput } from './FilterField';
import { rangeHint } from './listingFormat';

export const NAME_MIN = 3;
export const NAME_MAX = 200;
export const DESCRIPTION_MAX = 5000;
const PRICE_PATTERN = /^\d+(\.\d{1,2})?$/;
export const NUMBER_PATTERN = /^-?\d+(\.\d+)?$/;

/** Klucze błędów: `name`, `price`, `category`, `description`, `images`, `filter:<id>`. */
export type FormErrors = Record<string, string>;

export type ListingFormInitial = {
  name: string;
  /** Cena w formie do wyświetlenia, np. "12,99". */
  price: string;
  description: string;
  categoryId?: number;
  filters: Record<number, FilterInput>;
};

/** Dane z formularza w formacie API (po walidacji). */
export type ListingFormValues = {
  name: string;
  price: string;
  categoryId: number;
  description: string | undefined;
  filters: Record<number, FilterValue>;
};

/** Liczba wpisana przez użytkownika: przecinek zamieniamy na kropkę (działają oba, w każdym języku). */
export const normalizeNumber = (text: string) => text.trim().replace(',', '.');

/** Liczba z API w formie do pola tekstowego: po angielsku kropka, w pozostałych językach przecinek. */
export const formatNumberInput = (value: number | string, t: Translate) =>
  t.language === 'en' ? String(value) : String(value).replace('.', ',');

/** Węzły drzewa kategorii wskazane przez kolejne id (od kategorii głównej w dół). */
export function resolvePath(categories: Category[], path: number[]): Category[] {
  const nodes: Category[] = [];
  let level = categories;
  for (const id of path) {
    const node = level.find((category) => category.id === id);
    if (!node) break;
    nodes.push(node);
    level = node.children;
  }
  return nodes;
}

/** Ścieżka id od kategorii głównej do kategorii `id` (pusta, jeśli jej nie ma w drzewie). */
export function findPath(categories: Category[], id: number): number[] {
  for (const category of categories) {
    if (category.id === id) return [id];
    const rest = findPath(category.children, id);
    if (rest.length > 0) return [category.id, ...rest];
  }
  return [];
}

function validateFilter(filter: CategoryFilter, value: FilterInput): string | undefined {
  const { definition } = filter;
  if (definition.type === 'select' && (typeof value !== 'string' || !definition.options.includes(value))) {
    return translate('form.chooseFromList');
  }
  if (definition.type === 'range') {
    const text = typeof value === 'string' ? normalizeNumber(value) : '';
    if (!NUMBER_PATTERN.test(text)) return translate('form.numberRequired');
    const number = Number(text);
    const outOfRange =
      (definition.min != null && number < definition.min) || (definition.max != null && number > definition.max);
    if (outOfRange) return rangeHint(getTranslate(), definition.min, definition.max, definition.unit) ?? translate('form.outOfRange');
  }
  return undefined;
}

function toFilterValue(filter: CategoryFilter, value: FilterInput): FilterValue {
  return filter.definition.type === 'range' && typeof value === 'string' ? Number(normalizeNumber(value)) : value;
}

const EMPTY: ListingFormInitial = { name: '', price: '', description: '', filters: {} };

/**
 * Stan wspólnych pól ogłoszenia (tytuł, cena, kategoria, filtry, opis) dla dodawania i edycji.
 * `categories` musi być już wczytane, jeśli `initial.categoryId` jest podane.
 */
export function useListingForm(categories: Category[], initial: ListingFormInitial = EMPTY) {
  const t = useT();
  const [name, setNameState] = useState(initial.name);
  const [price, setPriceState] = useState(initial.price);
  const [description, setDescriptionState] = useState(initial.description);
  const [path, setPath] = useState<number[]>(() =>
    initial.categoryId ? findPath(categories, initial.categoryId) : [],
  );
  const [filterValues, setFilterValues] = useState<Record<number, FilterInput>>(initial.filters);
  const [errors, setErrors] = useState<FormErrors>({});
  const [generalError, setGeneralError] = useState<string | null>(null);

  const nodes = resolvePath(categories, path);
  const lastNode = nodes.at(-1);
  const leaf = lastNode?.selectable ? lastNode : undefined;
  const filters = leaf ? supportedFilters(leaf) : [];

  // Kolejne poziomy wyboru: kategorie główne, potem dzieci wybranego węzła, aż do liścia.
  const levels: { parent?: Category; options: Category[] }[] = [{ options: categories }];
  for (const node of nodes) {
    if (node.children.length > 0) levels.push({ parent: node, options: node.children });
  }

  const clearError = (key: string) => {
    setErrors((current) => {
      if (!(key in current)) return current;
      const { [key]: _removed, ...rest } = current;
      return rest;
    });
  };

  const setName = (text: string) => {
    setNameState(text);
    clearError('name');
  };
  const setPrice = (text: string) => {
    setPriceState(text);
    clearError('price');
  };
  const setDescription = (text: string) => {
    setDescriptionState(text);
    clearError('description');
  };

  const selectCategory = (level: number, id: number) => {
    const nextPath = [...path.slice(0, level), id];
    setPath(nextPath);
    clearError('category');

    // Po wyborze nowej kategorii zostają tylko wartości filtrów, które ona ma.
    const nextLast = resolvePath(categories, nextPath).at(-1);
    if (nextLast?.selectable) {
      const allowed = new Set(supportedFilters(nextLast).map((filter) => filter.id));
      setFilterValues((current) =>
        Object.fromEntries(Object.entries(current).filter(([filterId]) => allowed.has(Number(filterId)))),
      );
    }
  };

  /**
   * Dopasowuje wybór do świeżo pobranego drzewa. Kategoria mogła zmienić miejsce albo zniknąć (zostaje
   * wtedy najbliższa istniejąca nad nią), a z filtrów odpadają tylko wartości, które już nie pasują.
   */
  const syncCategories = (next: Category[]) => {
    const selected = path.at(-1);
    const moved = selected === undefined ? [] : findPath(next, selected);
    const nextNodes = resolvePath(next, moved.length > 0 ? moved : path);
    setPath(nextNodes.map((node) => node.id));
    const last = nextNodes.at(-1);
    if (!last?.selectable) return;
    const available = supportedFilters(last);
    setFilterValues((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([id, value]) => {
          const definition = available.find((filter) => filter.id === Number(id))?.definition;
          if (definition?.type === 'select') return typeof value === 'string' && definition.options.includes(value);
          return definition?.type === 'range' ? typeof value === 'string' : definition && typeof value === 'boolean';
        }),
      ),
    );
  };

  const setFilter = (id: number, value: FilterInput | undefined) => {
    setFilterValues((current) => {
      const { [id]: _previous, ...rest } = current;
      return value === undefined ? rest : { ...rest, [id]: value };
    });
    clearError(`filter:${id}`);
  };

  /**
   * Sprawdza pola i pokazuje błędy. Zwraca dane w formacie API albo null.
   * `extra` to dodatkowe błędy ekranu (np. brak zdjęć), pokazywane razem z błędami pól.
   */
  const validate = (extra: FormErrors = {}): ListingFormValues | null => {
    const found: FormErrors = { ...extra };
    const trimmedName = name.trim();
    if (trimmedName.length < NAME_MIN || trimmedName.length > NAME_MAX) {
      found.name = t('form.nameLength', { min: NAME_MIN, max: NAME_MAX });
    }
    if (!PRICE_PATTERN.test(normalizeNumber(price))) {
      found.price = t('form.priceExample');
    }
    if (!leaf) {
      found.category = lastNode ? t('form.subcategoryRequired') : t('form.categoryRequired');
    }
    if (description.trim().length > DESCRIPTION_MAX) {
      found.description = t('form.descriptionMax', { max: DESCRIPTION_MAX });
    }
    for (const filter of filters) {
      const value = filterValues[filter.id];
      if (value === undefined) continue;
      const message = validateFilter(filter, value);
      if (message) found[`filter:${filter.id}`] = message;
    }

    setErrors(found);
    if (Object.keys(found).length > 0 || !leaf) {
      setGeneralError(t('errors.fixFields'));
      return null;
    }
    setGeneralError(null);

    // Wysyłamy tylko filtry tej kategorii, które użytkownik ustawił.
    const payloadFilters: Record<number, FilterValue> = {};
    for (const filter of filters) {
      const value = filterValues[filter.id];
      if (value !== undefined) payloadFilters[filter.id] = toFilterValue(filter, value);
    }
    return {
      name: trimmedName,
      price: normalizeNumber(price),
      categoryId: leaf.id,
      description: description.trim() || undefined,
      filters: payloadFilters,
    };
  };

  /**
   * Pokazuje błąd z serwera przy polach. Cele, których formularz nie zna (np. `image:<i>`),
   * przekazuje do `onOtherTarget`; jeśli ten zwróci false, komunikat trafia pod formularz.
   */
  const showServerError = (
    parsed: ListingError,
    onOtherTarget: (target: string, message: string) => boolean = () => false,
  ) => {
    const fieldErrors: FormErrors = {};
    const unplaced: string[] = [];
    const visibleFilters = new Set(filters.map((filter) => `filter:${filter.id}`));
    const formFields = new Set(['name', 'price', 'category', 'description', 'images']);

    for (const [target, message] of Object.entries(parsed.fields)) {
      if (!message) continue;
      if (formFields.has(target) || visibleFilters.has(target)) fieldErrors[target] = message;
      else if (!onOtherTarget(target, message)) unplaced.push(message);
    }

    setErrors(fieldErrors);
    setGeneralError([parsed.general, ...unplaced].filter(Boolean).join('\n') || t('errors.fixFields'));
  };

  return {
    name,
    price,
    description,
    nodes,
    leaf,
    filters,
    levels,
    filterValues,
    errors,
    generalError,
    setName,
    setPrice,
    setDescription,
    selectCategory,
    syncCategories,
    setFilter,
    clearError,
    setErrors,
    setGeneralError,
    validate,
    showServerError,
  };
}

export type ListingForm = ReturnType<typeof useListingForm>;
