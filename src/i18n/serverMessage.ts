import type { PlainMessageKey, Translate } from './index';
import { pl } from './messages/pl';

const normalize = (text: string) => text.trim().replace(/\.$/, '');

const KEYS = new Map(
  Object.entries(pl)
    .filter(([, text]) => !text.includes('{'))
    .map(([key, text]) => [normalize(text), key as PlainMessageKey]),
);

/**
 * Tłumaczy komunikat backendu, który zawsze jest po polsku. Rozpoznaje go po treści z `messages/pl.ts`
 * (nowe dopisuj do grupy `server.*`); nieznany zwraca bez zmian, bo i tak mówi więcej niż ogólny błąd.
 */
export function serverMessage(text: string, t: Translate): string {
  if (t.language === 'pl') return text;
  const key = KEYS.get(normalize(text));
  if (key) return t(key);
  const filter = /^Nieprawidłowa wartość filtra „(.+)”\.$/.exec(text);
  if (filter) return t('server.filterInvalid', { name: filter[1] });
  const photo = /^Zdjęcie jest za duże \(maks\. (\d+) MB\)\.$/.exec(text);
  if (photo) return t('server.photoTooLarge', { max: photo[1] });
  return text;
}
