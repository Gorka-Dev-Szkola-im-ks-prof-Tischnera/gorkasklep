import type { Message } from '@/api/chat';

const timeFormat = new Intl.DateTimeFormat('pl-PL', { hour: '2-digit', minute: '2-digit' });
const dayFormat = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long' });
const dayWithYearFormat = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' });
const shortFormat = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short' });

export const isSameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

function isYesterday(date: Date): boolean {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  return isSameDay(date, yesterday);
}

/** Godzina wiadomości, np. „14:05”. */
export const formatTime = (date: Date) => timeFormat.format(date);

/** Nagłówek dnia w rozmowie: „Dzisiaj”, „Wczoraj”, „3 grudnia”. */
export function formatDay(date: Date): string {
  const now = new Date();
  if (isSameDay(date, now)) return 'Dzisiaj';
  if (isYesterday(date)) return 'Wczoraj';
  return (date.getFullYear() === now.getFullYear() ? dayFormat : dayWithYearFormat).format(date);
}

/** Czas ostatniej wiadomości na liście rozmów: godzina, „wczoraj” albo data. */
export function formatListTime(date: Date): string {
  if (isSameDay(date, new Date())) return timeFormat.format(date);
  return isYesterday(date) ? 'wczoraj' : shortFormat.format(date);
}

/** Wiadomość w jednej linii na liście rozmów. */
export function messagePreview({ body, image }: Message): string {
  const text = body.replace(/\s+/g, ' ');
  if (!image) return text;
  return text ? `Zdjęcie: ${text}` : 'Zdjęcie';
}
