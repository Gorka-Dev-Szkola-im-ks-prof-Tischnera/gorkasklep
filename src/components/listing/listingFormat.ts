import { parseServerDate } from '@/api/listings';

const priceFormat = new Intl.NumberFormat('pl-PL', { style: 'currency', currency: 'PLN' });
const dateFormat = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short', year: 'numeric' });

export const formatPrice = (price: number) => priceFormat.format(price);

/** Data z backendu (UTC bez strefy) w strefie telefonu, np. „22 gru 2026”. */
export const formatServerDate = (value: string) => dateFormat.format(parseServerDate(value));
