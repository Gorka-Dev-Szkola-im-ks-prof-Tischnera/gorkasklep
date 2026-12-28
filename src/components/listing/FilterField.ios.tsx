import { Toggle, VStack } from '@expo/ui/swift-ui';
import { disabled } from '@expo/ui/swift-ui/modifiers';
import type { ComponentProps } from 'react';

import { FormTextField, Supporting } from '@/components/swiftui';
import { useT } from '@/i18n';
import { DropdownField } from './DropdownField';
import type { FilterField as AndroidFilterField } from './FilterField';
import { rangeHint } from './listingFormat';

/** Pole jednego filtra kategorii. Renderuj wewnątrz `Form`; nieznane typy zwracają null. */
export function FilterField({ filter, value, onChange, error, enabled = true }: ComponentProps<typeof AndroidFilterField>) {
  const t = useT();
  const { definition } = filter;
  switch (definition.type) {
    case 'select':
      return (
        <DropdownField<string | undefined>
          label={filter.name}
          selectedLabel={typeof value === 'string' ? value : t('listing.notSelected')}
          options={[
            { value: undefined, label: t('listing.notSelected') },
            ...definition.options.map((option) => ({ value: option, label: option })),
          ]}
          onSelect={onChange}
          error={error}
          enabled={enabled}
        />
      );
    case 'range':
      return (
        <FormTextField
          label={filter.name}
          initialValue={typeof value === 'string' ? value : ''}
          onChange={(text) => onChange(text.trim() ? text : undefined)}
          unit={definition.unit ?? undefined}
          hint={rangeHint(t, definition.min, definition.max, definition.unit)}
          keyboard="numbers-and-punctuation"
          error={error}
          enabled={enabled}
        />
      );
    case 'boolean':
      return (
        <VStack alignment="leading" spacing={4}>
          <Toggle label={filter.name} isOn={value === true} onIsOnChange={onChange} modifiers={[disabled(!enabled)]} />
          <Supporting error={error} />
        </VStack>
      );
    default:
      return null;
  }
}
