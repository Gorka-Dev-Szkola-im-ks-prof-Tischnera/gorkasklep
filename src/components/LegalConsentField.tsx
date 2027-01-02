import { Column, RadioButton, Row, Text, TextButton } from '@expo/ui/jetpack-compose';
import { fillMaxWidth, toggleable, weight } from '@expo/ui/jetpack-compose/modifiers';

import type { LegalConsent } from '@/hooks/useLegalConsent';
import { useT } from '@/i18n';
import { spacing, typography, useAppTheme } from '@/theme';
import { openExternalLink, PRIVACY_URL, TERMS_URL } from '@/utils/externalLinks';

/** Zgoda na regulamin do zaznaczenia i linki do dokumentów. Renderuj wewnątrz `Host`. */
export function LegalConsentField({ consent }: { consent: LegalConsent }) {
  const t = useT();
  const { colors } = useAppTheme();
  return (
    <Column modifiers={[fillMaxWidth()]}>
      {/* Dotyk obsługuje cały wiersz, więc `RadioButton` nie ma własnego `onClick`. */}
      <Row
        verticalAlignment="center"
        horizontalArrangement={{ spacedBy: spacing.small }}
        modifiers={[fillMaxWidth(), toggleable(consent.accepted, consent.toggle, { role: 'radioButton' })]}
      >
        <RadioButton
          selected={consent.accepted}
          colors={consent.missing ? { unselectedColor: colors.error } : undefined}
        />
        <Text color={colors.onSurface} style={typography.body} modifiers={[weight(1)]}>{t('legal.accept')}</Text>
      </Row>
      {consent.missing && <Text color={colors.error}>{t('legal.required')}</Text>}
      <TextButton onClick={() => void openExternalLink(TERMS_URL)}>
        <Text>{t('legal.terms')}</Text>
      </TextButton>
      <TextButton onClick={() => void openExternalLink(PRIVACY_URL)}>
        <Text>{t('legal.privacy')}</Text>
      </TextButton>
    </Column>
  );
}
