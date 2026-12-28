import { isAxiosError } from 'axios';
import { getTranslate, translate, type PlainMessageKey, type Translate } from '@/i18n';
import { serverMessage } from '@/i18n/serverMessage';
import { API_URL, api, getAuthStatus, getErrorMessage, subscribeAuth } from './client';
import { getFavoritesVersion, syncFavorites } from './favorites';

// ---- Kategorie i filtry (GET /api/listing/categories) ----

export type FilterDefinition =
  | { type: 'select'; options: string[] }
  | { type: 'range'; unit?: string | null; min?: number | null; max?: number | null }
  | { type: 'boolean' };

export type CategoryFilter = { id: number; name: string; definition: FilterDefinition };

export type Category = {
  id: number;
  name: string;
  selectable: boolean;
  filters: CategoryFilter[];
  children: Category[];
};

function isKnownDefinition(definition: FilterDefinition | undefined): boolean {
  if (definition?.type === 'select') return Array.isArray(definition.options);
  return definition?.type === 'range' || definition?.type === 'boolean';
}

/** Filtry, które aplikacja umie wyświetlić. Nieznane typy są pomijane. */
export function supportedFilters(category: Category): CategoryFilter[] {
  return category.filters.filter((filter) => isKnownDefinition(filter.definition));
}

// Administrator może zmienić drzewo w każdej chwili, więc trzymamy je tylko chwilę: tyle, żeby
// przechodzenie między ogłoszeniami nie pobierało go za każdym razem.
const CATEGORIES_MAX_AGE_MS = 60_000;
let categoriesCache: Promise<Category[]> | null = null;
let categoriesFetchedAt = 0;

/** Kody 422, które oznaczają, że drzewo w aplikacji jest nieaktualne. */
const STALE_CATEGORIES_CODES = new Set<unknown>([
  'CATEGORY_NOT_FOUND',
  'CATEGORY_NOT_LEAF',
  'FILTER_NOT_ALLOWED',
  'FILTER_NOT_FOUND',
  'INVALID_FILTER_VALUE',
]);

subscribeAuth(() => {
  if (getAuthStatus() !== 'signedIn') categoriesCache = null;
});

export function fetchCategories({ force = false } = {}): Promise<Category[]> {
  if (!force && categoriesCache && Date.now() - categoriesFetchedAt < CATEGORIES_MAX_AGE_MS) return categoriesCache;
  const request = api
    .get<Category[]>('/api/listing/categories')
    .then((response) => response.data)
    .catch((error: unknown) => {
      // Nieudane pobranie nie może zostać w cache.
      if (categoriesCache === request) categoriesCache = null;
      throw error;
    });
  categoriesCache = request;
  categoriesFetchedAt = Date.now();
  return request;
}

// ---- Dodawanie ogłoszenia (POST /api/listing, multipart/form-data) ----

export type FilterValue = string | number | boolean;

export type NewListing = {
  name: string;
  /** Cena z kropką jako separatorem, np. "35.50". */
  price: string;
  categoryId: number;
  description?: string | undefined;
  /** Tylko filtry ustawione przez użytkownika. */
  filters: Record<number, FilterValue>;
  /** Lokalne URI plików JPEG; kolejność = kolejność wysyłania, pierwsze to zdjęcie główne. */
  imageUris: string[];
};

export type CreatedListing = {
  id: string;
  name: string;
  price: number;
  category_id: number;
  description: string | null;
  filters: { filter_id: number; value: FilterValue }[];
  images: { file_name: string; position: number }[];
};

export async function createListing(listing: NewListing): Promise<CreatedListing> {
  const form = new FormData();
  form.append('name', listing.name);
  form.append('price', listing.price);
  form.append('category_id', String(listing.categoryId));
  if (listing.description) form.append('description', listing.description);
  if (Object.keys(listing.filters).length > 0) form.append('filters', JSON.stringify(listing.filters));
  listing.imageUris.forEach((uri, index) => {
    // Plik w stylu React Native; typ się nie zgadza z webowym Blob, stąd rzutowanie.
    form.append('images', { uri, name: `photo-${index + 1}.jpg`, type: 'image/jpeg' } as unknown as Blob);
  });

  // Bez ręcznego Content-Type: axios w RN zostawia go platformie, która dopisze boundary.
  // Wysyłka do 10 zdjęć trwa dłużej niż domyślne 15 s.
  const response = await api.post<CreatedListing>('/api/listing', form, { timeout: 120_000 });
  return response.data;
}

// ---- Lista i wyszukiwanie, szczegóły, edycja, usuwanie ----

/** `pending`/`processing` = czeka na weryfikację, `rejected` = odrzucone. */
export type ListingStatus = 'pending' | 'processing' | 'accepted' | 'rejected';

/** W trakcie weryfikacji backend odrzuca edycję (409 `LISTING_BEING_VERIFIED`); usuwanie działa. */
export function isBeingVerified(status: ListingStatus): boolean {
  return status === 'pending' || status === 'processing';
}

/** Publiczne dane autora; nick jest `null`, gdy konto nie ma profilu. */
export type ListingAuthor = { id: string; username: string | null; avatar_url: string | null };

export type ListingSummary = {
  id: string;
  name: string;
  price: number;
  /** Ścieżka zdjęcia głównego (`/media/listings/...`) albo null. */
  main_image: string | null;
  status: ListingStatus;
  is_mine: boolean;
  is_favorite: boolean;
  /** UTC bez strefy, np. "2026-12-21T16:45:12.803000". */
  created_at: string;
  author: ListingAuthor;
};

export type ListingPage = { items: ListingSummary[]; next_offset: number | null };

export type ListingDetails = Omit<ListingSummary, 'main_image'> & {
  category_id: number;
  description: string | null;
  updated_at: string;
  filters: { filter_id: number; value: FilterValue }[];
  images: { url: string; position: number }[];
};

/** Pola do zmiany; pominięte zostają bez zmian. `filters` zastępuje wszystkie filtry. */
export type ListingPatch = Partial<{
  name: string;
  price: string;
  category_id: number;
  description: string | null;
  filters: Record<number, FilterValue>;
}>;

export const LISTINGS_PAGE_SIZE = 20;

/** Pełny adres pliku z backendu (zdjęcia są pod `/media/...`, bez logowania). */
export function mediaUrl(path: string): string {
  return /^https?:\/\//.test(path) ? path : `${API_URL}${path}`;
}

/** Data z backendu (UTC bez strefy, mikrosekundy) jako `Date`. */
export function parseServerDate(value: string): Date {
  const trimmed = value.replace(/(\.\d{3})\d+/, '$1');
  return new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(trimmed) ? trimmed : `${trimmed}Z`);
}

export type ListingSort = 'newest' | 'price_asc' | 'price_desc';

/** Warunek filtra w wyszukiwaniu: `select` = dowolna z wartości, `range` = co najmniej jedna granica. */
export type FilterCondition = string[] | { min?: number; max?: number } | boolean;

/** Kryteria GET /api/listing; pominięte nie są wysyłane. Ceny z kropką, np. "35.50". */
export type ListingSearchParams = {
  q?: string;
  categoryId?: number;
  priceMin?: string;
  priceMax?: string;
  filters?: Record<number, FilterCondition>;
  sort?: ListingSort;
  favorites?: boolean;
  mine?: boolean;
  /** Ogłoszenia jednej osoby. */
  userId?: string;
};

/** Pusty warunek (`[]`, `{}`) backend odrzuca z 422, więc go nie wysyłamy. */
function isEmptyCondition(condition: FilterCondition): boolean {
  if (typeof condition === 'boolean') return false;
  if (Array.isArray(condition)) return condition.length === 0;
  return condition.min === undefined && condition.max === undefined;
}

export async function fetchListings(
  { q, categoryId, priceMin, priceMax, filters = {}, sort, favorites, mine, userId }: ListingSearchParams,
  offset: number,
  signal?: AbortSignal,
): Promise<ListingPage> {
  const conditions = Object.entries(filters).filter(([, condition]) => !isEmptyCondition(condition));
  const favoritesVersion = getFavoritesVersion();
  const response = await api.get<ListingPage>('/api/listing', {
    // axios pomija parametry `undefined` i sam koduje wartości.
    params: {
      q: q || undefined,
      category_id: categoryId,
      price_min: priceMin || undefined,
      price_max: priceMax || undefined,
      filters: conditions.length > 0 ? JSON.stringify(Object.fromEntries(conditions)) : undefined,
      sort,
      favorites: favorites || undefined,
      mine: mine || undefined,
      user_id: userId,
      limit: LISTINGS_PAGE_SIZE,
      offset,
    },
    signal,
  });
  syncFavorites(response.data.items, favoritesVersion);
  return response.data;
}

export function fetchMyListings(offset: number): Promise<ListingPage> {
  return fetchListings({ mine: true }, offset);
}

export async function fetchListing(id: string): Promise<ListingDetails> {
  const favoritesVersion = getFavoritesVersion();
  const response = await api.get<ListingDetails>(`/api/listing/${encodeURIComponent(id)}`);
  syncFavorites([response.data], favoritesVersion);
  return response.data;
}

export async function updateListing(id: string, patch: ListingPatch): Promise<ListingDetails> {
  const response = await api.patch<ListingDetails>(`/api/listing/${encodeURIComponent(id)}`, patch);
  return response.data;
}

export async function deleteListing(id: string): Promise<void> {
  await api.delete(`/api/listing/${encodeURIComponent(id)}`);
}

// ---- Błędy ----

const SEARCH_VALIDATION_MESSAGES: Record<string, PlainMessageKey> = {
  q: 'search.textTooLong',
  category_id: 'search.categoryAgain',
  price_min: 'search.fixMin',
  price_max: 'search.fixMax',
  filters: 'search.fixFilters',
  sort: 'search.sortAgain',
};

/** Komunikat błędu GET /api/listing. 422 ma `detail` jako `{ code, message }` albo tablicę `{ loc, msg }`. */
export function getSearchErrorMessage(error: unknown, fallback: string): string {
  if (!isAxiosError<{ detail?: unknown }>(error) || error.response?.status !== 422) {
    return getErrorMessage(error, fallback);
  }
  const detail = error.response.data?.detail;
  if (Array.isArray(detail)) {
    // `loc` to ["query", "<parametr>", ...]; komunikaty FastAPI są po angielsku, więc dajemy własne.
    const messages = (detail as { loc?: unknown }[]).map((item) => {
      const field = Array.isArray(item?.loc) ? item.loc[1] : undefined;
      return translate((typeof field === 'string' && SEARCH_VALIDATION_MESSAGES[field]) || 'search.fixCriteria');
    });
    return [...new Set(messages)].join('\n') || fallback;
  }
  // Nieznana kategoria albo filtr: drzewo w pamięci jest nieaktualne, panel filtrów pobierze nowe.
  const code = (detail as BusinessDetail | null | undefined)?.code;
  if (STALE_CATEGORIES_CODES.has(code)) categoriesCache = null;
  return getErrorMessage(error, fallback);
}

/**
 * Pole formularza, którego dotyczy błąd: `name`, `price`, `category`, `description`,
 * `images`, `filter:<id>` albo `image:<index>` (indeks w kolejności wysyłania).
 */
export type ListingErrorTarget =
  | 'name'
  | 'price'
  | 'category'
  | 'description'
  | 'images'
  | 'filters'
  | `filter:${number}`
  | `image:${number}`;

export type ListingError = {
  /** Pola do podświetlenia z komunikatem dla każdego. */
  fields: Partial<Record<ListingErrorTarget, string>>;
  /** Komunikat bez przypisanego pola (pokazywany pod formularzem). */
  general?: string;
  /** Lista kategorii jest nieaktualna i trzeba ją pobrać ponownie. */
  reloadCategories?: boolean;
};

// Komunikaty FastAPI są po angielsku; zamiast nich pokazujemy własne.
const VALIDATION_MESSAGES: Record<string, { target: ListingErrorTarget; message: (t: Translate) => string }> = {
  name: { target: 'name', message: (t) => t('form.nameLength', { min: 3, max: 200 }) },
  price: { target: 'price', message: (t) => t('form.priceInvalid') },
  category_id: { target: 'category', message: (t) => t('form.categoryRequired') },
  description: { target: 'description', message: (t) => t('form.descriptionMax', { max: 5000 }) },
  images: { target: 'images', message: (t) => t('form.photoCount') },
  filters: { target: 'filters', message: (t) => t('form.filtersInvalid') },
};

type BusinessDetail = { code?: unknown; message?: unknown; filter_id?: unknown; index?: unknown };

/** Zamienia błąd z POST /api/listing na komunikaty przypisane do pól formularza. */
export function parseListingError(error: unknown, fallback: string): ListingError {
  if (!isAxiosError<{ detail?: unknown }>(error)) {
    return { fields: {}, general: error instanceof Error ? error.message : fallback };
  }
  if (!error.response) {
    return { fields: {}, general: translate('errors.offline') };
  }

  const { status } = error.response;
  const detail = error.response.data?.detail;

  // Walidacja FastAPI: `detail` to tablica `{ loc: ["body", "<pole>"], msg }`.
  if (Array.isArray(detail)) {
    const fields: ListingError['fields'] = {};
    let unknownField = false;
    for (const item of detail as { loc?: unknown[] }[]) {
      const key = Array.isArray(item?.loc) ? item.loc[1] : undefined;
      const mapped = typeof key === 'string' ? VALIDATION_MESSAGES[key] : undefined;
      if (mapped) fields[mapped.target] = mapped.message(getTranslate());
      else unknownField = true;
    }
    return { fields, general: unknownField ? translate('errors.checkForm') : undefined };
  }

  if (detail && typeof detail === 'object') {
    const { code, message: rawMessage, filter_id, index } = detail as BusinessDetail;
    const message = typeof rawMessage === 'string' && rawMessage.trim() ? serverMessage(rawMessage, getTranslate()) : fallback;
    if (STALE_CATEGORIES_CODES.has(code)) {
      const isCategory = code === 'CATEGORY_NOT_FOUND' || code === 'CATEGORY_NOT_LEAF';
      const target = isCategory ? 'category' : typeof filter_id === 'number' ? (`filter:${filter_id}` as const) : null;
      // Komunikat jest też ogólny: po pobraniu nowego drzewa pola, którego dotyczy, może już nie być.
      return { fields: target ? { [target]: message } : {}, general: message, reloadCategories: true };
    }
    switch (code) {
      case 'INVALID_IMAGE_COUNT':
        return { fields: { images: message } };
      case 'INVALID_IMAGE':
      case 'IMAGE_TOO_LARGE':
        return typeof index === 'number'
          ? { fields: { [`image:${index}`]: message } }
          : { fields: { images: message } };
      default:
        return { fields: {}, general: message };
    }
  }

  if (typeof detail === 'string' && detail.trim()) return { fields: {}, general: serverMessage(detail, getTranslate()) };
  return { fields: {}, general: translate('errors.http', { message: fallback, status }) };
}
