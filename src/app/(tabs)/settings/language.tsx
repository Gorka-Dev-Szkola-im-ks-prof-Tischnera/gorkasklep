import { Column, ListItem, RadioButton, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth, selectable, selectableGroup } from '@expo/ui/jetpack-compose/modifiers';
import { ScrollView } from 'react-native';

import { Host } from '@/components/ComposeHost';
import { useLanguageOptions } from '@/hooks/useLanguageOptions';
import { setLanguagePreference, useLanguagePreference } from '@/i18n';
import { layout, useAppTheme } from '@/theme';

export default function LanguageScreen() {
  const { scheme, colors } = useAppTheme();
  const preference = useLanguagePreference();
  const options = useLanguageOptions();

  return (
    <ScrollView style={[layout.screen, { backgroundColor: colors.background }]}>
      <Host matchContents={{ vertical: true }} colorScheme={scheme} style={layout.fullWidth}>
        <Column modifiers={[fillMaxWidth(), selectableGroup()]}>
          {options.map(({ value, label }) => (
            <ListItem
              key={value}
              modifiers={[
                fillMaxWidth(),
                selectable(value === preference, () => setLanguagePreference(value), 'radioButton'),
              ]}
            >
              <ListItem.LeadingContent>
                <RadioButton selected={value === preference} />
              </ListItem.LeadingContent>
              <ListItem.HeadlineContent>
                <Text>{label}</Text>
              </ListItem.HeadlineContent>
            </ListItem>
          ))}
        </Column>
      </Host>
    </ScrollView>
  );
}
