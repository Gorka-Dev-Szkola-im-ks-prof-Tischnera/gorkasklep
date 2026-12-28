import { getLocales } from 'expo-localization';
import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { de } from './messages/de';
import { en } from './messages/en';
import { pl, type Messages } from './messages/pl';
import { uk } from './messages/uk';

export type Language = 'pl' | 'en' | 'de' | 'uk';
/** `system` = język telefonu. */
export type LanguagePreference = Language | 'system';

/** Każdy język pod własną nazwą, żeby dało się go znaleźć niezależnie od bieżącego. */
export const LANGUAGES: { code: Language; name: string }[] = [
  { code: 'pl', name: 'Polski' },
  { code: 'en', name: 'English' },
  { code: 'de', name: 'Deutsch' },
  { code: 'uk', name: 'Українська' },
];

const MESSAGES: Record<Language, Messages> = { pl, en, de, uk };
// Angielski brytyjski: dzień przed miesiącem i zegar 24-godzinny.
const LOCALES: Record<Language, string> = { pl: 'pl-PL', en: 'en-GB', de: 'de-DE', uk: 'uk-UA' };

export type MessageKey = keyof typeof pl;
type ParamsIn<Text extends string> = Text extends `${string}{${infer Name}}${infer Rest}` ? Name | ParamsIn<Rest> : never;
type ParamsOf<Key extends MessageKey> = ParamsIn<(typeof pl)[Key]>;
/** Klucz tekstu bez parametrów, np. dla etykiet trzymanych w stałych. */
export type PlainMessageKey = { [Key in MessageKey]: [ParamsOf<Key>] extends [never] ? Key : never }[MessageKey];

type TranslateFunction = <Key extends MessageKey>(
  key: Key,
  ...args: [ParamsOf<Key>] extends [never] ? [] : [params: Record<ParamsOf<Key>, string | number>]
) => string;

export type Translate = TranslateFunction & {
  readonly language: Language;
  /** Do `Intl`, np. „pl-PL”. */
  readonly locale: string;
};

function createTranslate(language: Language): Translate {
  const messages = MESSAGES[language];
  const translateKey = (key: MessageKey, params?: Record<string, string | number>) =>
    params
      ? messages[key].replace(/\{(\w+)\}/g, (placeholder, name: string) => String(params[name] ?? placeholder))
      : messages[key];
  return Object.assign(translateKey, { language, locale: LOCALES[language] }) as Translate;
}

const TRANSLATES: Record<Language, Translate> = {
  pl: createTranslate('pl'),
  en: createTranslate('en'),
  de: createTranslate('de'),
  uk: createTranslate('uk'),
};

const isLanguage = (value: unknown): value is Language => LANGUAGES.some(({ code }) => code === value);

/** Język telefonu, a gdy go nie obsługujemy: angielski. */
function getSystemLanguage(): Language {
  const code = getLocales()[0]?.languageCode;
  return isLanguage(code) ? code : 'en';
}

// ---- Wybrany język (czytany synchronicznie, żeby pierwszy ekran był już przetłumaczony) ----

const STORAGE_KEY = 'language';

function readPreference(): LanguagePreference {
  try {
    const saved = SecureStore.getItem(STORAGE_KEY);
    return isLanguage(saved) ? saved : 'system';
  } catch {
    return 'system';
  }
}

let preference = readPreference();
let current = TRANSLATES[preference === 'system' ? getSystemLanguage() : preference];
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function update() {
  current = TRANSLATES[preference === 'system' ? getSystemLanguage() : preference];
  listeners.forEach((listener) => listener());
}

export const getLanguagePreference = () => preference;

export function setLanguagePreference(next: LanguagePreference) {
  preference = next;
  update();
  try {
    SecureStore.setItem(STORAGE_KEY, next);
  } catch {
    // Wybór działa do zamknięcia aplikacji; potem wróci poprzedni.
  }
}

// Na Androidzie zmiana języka telefonu nie uruchamia aplikacji od nowa.
AppState.addEventListener('change', (state) => {
  if (state === 'active' && preference === 'system') update();
});

/** Tłumaczenie dla bieżącego języka. Do przekazania funkcjom, które przyjmują `Translate`. */
export const getTranslate = () => current;

/**
 * Tłumaczenia do renderowania; zmiana języka odświeża komponent. W JSX i funkcjach wołanych podczas
 * renderu używaj tylko tego: wynik `translate()` React Compiler zapamiętałby w starym języku.
 */
export const useT = () => useSyncExternalStore(subscribe, getTranslate);

export const useLanguagePreference = () => useSyncExternalStore(subscribe, getLanguagePreference);

/** Tłumaczenie poza renderem: toasty, alerty, błędy i inne teksty tworzone w reakcji na zdarzenie. */
export const translate: TranslateFunction = (key, ...args) => current(key, ...args);
