import type { Message } from '@/api/chat';
import type { Translate } from '@/i18n';

type Formatters = Record<'time' | 'day' | 'dayWithYear' | 'short', Intl.DateTimeFormat>;

// Tworzenie formatów `Intl` jest drogie, a listy wołają je dla każdego wiersza.
const cache = new Map<string, Formatters>();

function formatters({ locale }: Translate): Formatters {
  let result = cache.get(locale);
  if (!result) {
    result = {
      time: new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }),
      day: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }),
      dayWithYear: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }),
      short: new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }),
    };
    cache.set(locale, result);
  }
  return result;
}

export const isSameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

function isYesterday(date: Date): boolean {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  return isSameDay(date, yesterday);
}

/** Godzina wiadomości, np. „14:05”. */
export const formatTime = (date: Date, t: Translate) => formatters(t).time.format(date);

/** Nagłówek dnia w rozmowie: „Dzisiaj”, „Wczoraj”, „3 grudnia”. */
export function formatDay(date: Date, t: Translate): string {
  const now = new Date();
  if (isSameDay(date, now)) return t('chat.today');
  if (isYesterday(date)) return t('chat.yesterday');
  return formatters(t)[date.getFullYear() === now.getFullYear() ? 'day' : 'dayWithYear'].format(date);
}

/** Czas ostatniej wiadomości na liście rozmów: godzina, „wczoraj” albo data. */
export function formatListTime(date: Date, t: Translate): string {
  if (isSameDay(date, new Date())) return formatters(t).time.format(date);
  return isYesterday(date) ? t('chat.yesterdayShort') : formatters(t).short.format(date);
}

/** Wiadomość w jednej linii na liście rozmów. */
export function messagePreview({ body, image }: Message, t: Translate): string {
  const text = body.replace(/\s+/g, ' ');
  if (!image) return text;
  return text ? t('chat.photoWithText', { text }) : t('photo.photo');
}
