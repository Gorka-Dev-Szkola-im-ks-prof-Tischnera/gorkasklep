import { parseServerDate } from '@/api/listings';

const priceFormat = new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN' });
const dateFormat = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' });

const monthFormat = new Intl.DateTimeFormat('pl-PL', { month: 'long', year: 'numeric' });

export const formatPrice = (price: number) => priceFormat.format(price);

/** Miesiąc i rok, np. „listopad 2026”. */
export const formatServerMonth = (value: string) => monthFormat.format(parseServerDate(value));

/** Data z backendu (UTC bez strefy) w strefie telefonu, np. „22 gru 2026”. */
export const formatServerDate = (value: string) => dateFormat.format(parseServerDate(value));

/** Nick do pokazania; konto bez profilu go nie ma. */
export const displayName = (username: string | null | undefined) => username || 'Użytkownik';

/** Tekst zakresu, np. „Od 20 do 50 EU”. */
export function rangeHint(min?: number | null, max?: number | null, unit?: string | null): string | undefined {
  const suffix = unit ? ` ${unit}` : '';
  if (min != null && max != null) return `Od ${min} do ${max}${suffix}`;
  if (min != null) return `Minimum ${min}${suffix}`;
  if (max != null) return `Maksimum ${max}${suffix}`;
  return undefined;
}
