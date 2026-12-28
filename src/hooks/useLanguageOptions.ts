import { LANGUAGES, useLanguagePreference, useT, type LanguagePreference } from '@/i18n';

/** Pozycje do wyboru: język systemu i każdy obsługiwany język pod własną nazwą. */
export function useLanguageOptions(): { value: LanguagePreference; label: string }[] {
  const t = useT();
  return [
    { value: 'system', label: t('settings.languageSystem') },
    ...LANGUAGES.map(({ code, name }) => ({ value: code, label: name })),
  ];
}

/** Bieżący wybór, np. „Deutsch” albo „Język systemu”. */
export function useLanguageLabel(): string {
  const preference = useLanguagePreference();
  return useLanguageOptions().find(({ value }) => value === preference)?.label ?? '';
}
