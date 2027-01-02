import { Button, HStack, Image, Section, Text } from '@expo/ui/swift-ui';
import { accessibilityAddTraits, buttonStyle, contentShape, foregroundStyle, shapes } from '@expo/ui/swift-ui/modifiers';

import { FormButton, Supporting } from '@/components/swiftui';
import type { LegalConsent } from '@/hooks/useLegalConsent';
import { useT } from '@/i18n';
import { useAppTheme } from '@/theme';
import { openExternalLink, PRIVACY_URL, TERMS_URL } from '@/utils/externalLinks';

/** Zgoda na regulamin do zaznaczenia i linki do dokumentów. Renderuj wewnątrz `FormScreen`. */
export function LegalConsentField({ consent }: { consent: LegalConsent }) {
  const t = useT();
  const { colors } = useAppTheme();
  const circle = consent.missing ? colors.error : colors.onSurfaceVariant;
  return (
    <Section footer={<Supporting error={consent.missing ? t('legal.required') : undefined} />}>
      <Button
        onPress={consent.toggle}
        modifiers={[buttonStyle('plain'), ...(consent.accepted ? [accessibilityAddTraits(['isSelected'])] : [])]}
      >
        {/* SwiftUI na iOS nie ma przycisku radio, więc rysują go symbole. */}
        <HStack spacing={12} modifiers={[contentShape(shapes.rectangle())]}>
          <Image
            systemName={consent.accepted ? 'largecircle.fill.circle' : 'circle'}
            size={22}
            color={consent.accepted ? colors.primary : circle}
          />
          <Text modifiers={[foregroundStyle(colors.onSurface)]}>{t('legal.accept')}</Text>
        </HStack>
      </Button>
      <FormButton kind="plain" label={t('legal.terms')} onPress={() => void openExternalLink(TERMS_URL)} />
      <FormButton kind="plain" label={t('legal.privacy')} onPress={() => void openExternalLink(PRIVACY_URL)} />
    </Section>
  );
}
