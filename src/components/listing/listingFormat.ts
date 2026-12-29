import { parseServerDate } from '@/api/listings';
import type { Translate } from '@/i18n';

// `t` jest argumentem, a nie importem: po zmianie języka React Compiler przelicza tylko to, co od niego zależy.

type Formatters = { price: Intl.NumberFormat; wholePrice: Intl.NumberFormat; date: Intl.DateTimeFormat; month: Intl.DateTimeFormat };

// Tworzenie formatów `Intl` jest drogie, a listy wołają je dla każdego wiersza.
const cache = new Map<string, Formatters>();

function formatters({ locale }: Translate): Formatters {
  let result = cache.get(locale);
  if (!result) {
    result = {
      price: new Intl.NumberFormat(locale, { style: 'currency', currency: 'PLN' }),
      wholePrice: new Intl.NumberFormat(locale, { style: 'currency', currency: 'PLN', maximumFractionDigits: 0 }),
      date: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }),
      month: new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }),
    };
    cache.set(locale, result);
  }
  return result;
}

/** „25 zł”, a z groszami „25,50 zł”. */
export function formatPrice(price: number, t: Translate) {
  const { price: exact, wholePrice } = formatters(t);
  return (Number.isInteger(price) ? wholePrice : exact).format(price);
}

/** Miesiąc i rok, np. „listopad 2026”. */
export const formatServerMonth = (value: string, t: Translate) => formatters(t).month.format(parseServerDate(value));

/** Data z backendu (UTC bez strefy) w strefie telefonu, np. „22 gru 2026”. */
export const formatServerDate = (value: string, t: Translate) => formatters(t).date.format(parseServerDate(value));

/** Nick do pokazania; konto bez profilu go nie ma. */
export const displayName = (username: string | null | undefined, t: Translate) => username || t('common.user');

/** Tekst zakresu, np. „Od 20 do 50 EU”. */
export function rangeHint(
  t: Translate,
  min?: number | null,
  max?: number | null,
  unit?: string | null,
): string | undefined {
  const suffix = unit ? ` ${unit}` : '';
  if (min != null && max != null) return t('form.range', { min, max }) + suffix;
  if (min != null) return t('form.rangeMin', { min }) + suffix;
  if (max != null) return t('form.rangeMax', { max }) + suffix;
  return undefined;
}
