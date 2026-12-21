import { isAxiosError } from 'axios';
import { API_URL, api, getAuthStatus, subscribeAuth } from './client';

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

const KNOWN_FILTER_TYPES = new Set(['select', 'range', 'boolean']);

/** Filtry, które aplikacja umie wyświetlić. Nieznane typy są pomijane. */
export function supportedFilters(category: Category): CategoryFilter[] {
  return category.filters.filter((filter) => KNOWN_FILTER_TYPES.has(filter.definition?.type));
}

/** Ogłoszenie można dodać tylko w kategorii wybieralnej i bez podkategorii. */
export function isLeafCategory(category: Category): boolean {
  return category.selectable && category.children.length === 0;
}

// Lista zmienia się rzadko, więc trzymamy ją w pamięci do końca sesji.
let categoriesCache: Promise<Category[]> | null = null;

subscribeAuth(() => {
  if (getAuthStatus() !== 'signedIn') categoriesCache = null;
});

export function fetchCategories({ force = false } = {}): Promise<Category[]> {
  if (force) categoriesCache = null;
  categoriesCache ??= api
    .get<Category[]>('/api/listing/categories')
    .then((response) => response.data)
    .catch((error: unknown) => {
      // Nieudane pobranie nie może zostać w cache.
      categoriesCache = null;
      throw error;
    });
  return categoriesCache;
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

// ---- Moje ogłoszenia: lista, szczegóły, edycja, usuwanie ----

/** `pending`/`processing` = czeka na weryfikację, `rejected` = odrzucone. */
export type ListingStatus = 'pending' | 'processing' | 'accepted' | 'rejected';

export type ListingSummary = {
  id: string;
  name: string;
  price: number;
  /** Ścieżka zdjęcia głównego (`/media/listings/...`) albo null. */
  main_image: string | null;
  status: ListingStatus;
  is_mine: boolean;
  /** UTC bez strefy, np. "2026-12-21T16:45:12.803000". */
  created_at: string;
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

export async function fetchMyListings(offset: number): Promise<ListingPage> {
  const response = await api.get<ListingPage>('/api/listing', {
    params: { mine: true, limit: LISTINGS_PAGE_SIZE, offset },
  });
  return response.data;
}

export async function fetchListing(id: string): Promise<ListingDetails> {
  const response = await api.get<ListingDetails>(`/api/listing/${encodeURIComponent(id)}`);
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
const VALIDATION_MESSAGES: Record<string, { target: ListingErrorTarget; message: string }> = {
  name: { target: 'name', message: 'Nazwa musi mieć od 3 do 200 znaków' },
  price: { target: 'price', message: 'Podaj poprawną cenę (liczba ≥ 0, maks. 2 miejsca po przecinku)' },
  category_id: { target: 'category', message: 'Wybierz kategorię' },
  description: { target: 'description', message: 'Opis może mieć maksymalnie 5000 znaków' },
  images: { target: 'images', message: 'Dodaj od 1 do 10 zdjęć' },
  filters: { target: 'filters', message: 'Nieprawidłowe wartości filtrów' },
};

type BusinessDetail = { code?: unknown; message?: unknown; filter_id?: unknown; index?: unknown };

/** Zamienia błąd z POST /api/listing na komunikaty przypisane do pól formularza. */
export function parseListingError(error: unknown, fallback: string): ListingError {
  if (!isAxiosError<{ detail?: unknown }>(error)) {
    return { fields: {}, general: error instanceof Error ? error.message : fallback };
  }
  if (!error.response) {
    return { fields: {}, general: 'Brak połączenia z serwerem. Spróbuj ponownie.' };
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
      if (mapped) fields[mapped.target] = mapped.message;
      else unknownField = true;
    }
    return { fields, general: unknownField ? 'Sprawdź poprawność formularza.' : undefined };
  }

  if (detail && typeof detail === 'object') {
    const { code, message: rawMessage, filter_id, index } = detail as BusinessDetail;
    const message = typeof rawMessage === 'string' && rawMessage.trim() ? rawMessage : fallback;
    switch (code) {
      case 'CATEGORY_NOT_FOUND':
        return { fields: { category: message }, reloadCategories: true };
      case 'CATEGORY_NOT_LEAF':
        return { fields: { category: message } };
      case 'FILTER_NOT_ALLOWED':
      case 'INVALID_FILTER_VALUE':
        return typeof filter_id === 'number'
          ? { fields: { [`filter:${filter_id}`]: message } }
          : { fields: { filters: message } };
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

  if (typeof detail === 'string' && detail.trim()) return { fields: {}, general: detail };
  return { fields: {}, general: `${fallback} (HTTP ${status}).` };
}
