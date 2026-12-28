import { Section } from '@expo/ui/swift-ui';

import { FormScreen, NavigationRow } from '@/components/swiftui';
import { useLanguageOptions } from '@/hooks/useLanguageOptions';
import { setLanguagePreference, useLanguagePreference } from '@/i18n';

export default function LanguageScreen() {
  const preference = useLanguagePreference();
  const options = useLanguageOptions();

  return (
    <FormScreen>
      <Section>
        {options.map(({ value, label }) => (
          <NavigationRow
            key={value}
            title={label}
            selected={value === preference}
            onPress={() => setLanguagePreference(value)}
          />
        ))}
      </Section>
    </FormScreen>
  );
}
