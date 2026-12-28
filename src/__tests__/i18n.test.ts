import { act, renderHook } from '@testing-library/react-native';
import { getLocales } from 'expo-localization';
import * as SecureStore from 'expo-secure-store';

import { getErrorMessage } from '@/api/client';
import { formatPrice, formatServerDate } from '@/components/listing/listingFormat';
import { getTranslate, LANGUAGES, setLanguagePreference, translate, useT, type Language } from '@/i18n';
import { de } from '@/i18n/messages/de';
import { en } from '@/i18n/messages/en';
import { pl } from '@/i18n/messages/pl';
import { uk } from '@/i18n/messages/uk';
import { serverMessage } from '@/i18n/serverMessage';
import { httpError } from '@/test/server';

const setSystem = (languageCode: string | null) =>
  jest.mocked(getLocales).mockReturnValue([{ languageCode }] as unknown as ReturnType<typeof getLocales>);

afterEach(() => {
  setSystem('pl');
  setLanguagePreference('system');
});

test.each([['pl', 'pl'], ['uk', 'uk'], ['de', 'de'], ['en', 'en'], ['fr', 'en'], [null, 'en']])(
  'język telefonu %s daje %s',
  (system, expected) => {
    setSystem(system);
    setLanguagePreference('system');
    expect(getTranslate().language).toBe(expected);
  },
);

test('wybór użytkownika wygrywa z językiem telefonu i jest zapamiętany', () => {
  setSystem('de');
  setLanguagePreference('uk');
  expect(translate('auth.signIn')).toBe(uk['auth.signIn']);
  expect(SecureStore.getItem('language')).toBe('uk');
  jest.isolateModules(() => {
    const restarted = jest.requireActual<typeof import('@/i18n')>('@/i18n');
    expect(restarted.getTranslate().language).toBe('uk');
  });
});

test('zmiana języka odświeża komponenty', async () => {
  const { result } = await renderHook(() => useT()('common.cancel'));
  expect(result.current).toBe('Anuluj');
  await act(async () => setLanguagePreference('de'));
  expect(result.current).toBe('Abbrechen');
});

test('każde tłumaczenie ma tekst i te same parametry co polskie', () => {
  const params = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
  for (const messages of [en, de, uk]) {
    for (const [key, text] of Object.entries(pl)) {
      const translated = messages[key as keyof typeof pl];
      expect(translated.trim()).not.toBe('');
      expect([key, params(translated)]).toEqual([key, params(text)]);
    }
  }
});

test('komunikaty backendu są tłumaczone, a nieznane zostają', () => {
  setLanguagePreference('en');
  const t = getTranslate();
  expect(getErrorMessage(httpError(401, { detail: 'Niepoprawny login lub hasło' }), 'x')).toBe('Incorrect email or password');
  expect(serverMessage('Ta nazwa użytkownika jest już zajęta.', t)).toBe('This username is already taken');
  expect(serverMessage('Nieprawidłowa wartość filtra „Rozmiar”.', t)).toBe('Invalid value for “Rozmiar”.');
  expect(serverMessage('Zdjęcie jest za duże (maks. 10 MB).', t)).toBe('The photo is too large (max. 10 MB).');
  expect(serverMessage('Coś nowego', t)).toBe('Coś nowego');
});

test('ceny i daty mają format języka', () => {
  const format = (language: Language) => {
    setLanguagePreference(language);
    const t = getTranslate();
    return [formatPrice(1234.5, t), formatServerDate('2026-12-22T12:00:00', t)].map((text) => text.replace(/\s/g, ' '));
  };
  expect(LANGUAGES.map(({ code }) => format(code))).toMatchObject([
    ['1234,50 zł', '22 gru 2026'],
    ['PLN 1,234.50', '22 Dec 2026'],
    ['1.234,50 PLN', '22. Dez. 2026'],
    [expect.stringContaining('1 234,50'), expect.stringContaining('22 груд')],
  ]);
});
