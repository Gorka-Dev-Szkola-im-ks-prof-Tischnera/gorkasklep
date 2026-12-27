import { HStack, Picker, Section, Text } from '@expo/ui/swift-ui';
import { pickerStyle, tag } from '@expo/ui/swift-ui/modifiers';
import type { ComponentProps } from 'react';

import { FormTextField, NavigationRow, Supporting } from '@/components/swiftui';
import { rangeHint } from './listingFormat';
import type {
  MinMaxField as AndroidMinMaxField,
  MinMaxInput,
  SearchFilterField as AndroidSearchFilterField,
} from './SearchFilterField';

export const EMPTY_MIN_MAX: MinMaxInput = { min: '', max: '' };

const BOOLEAN_OPTIONS = [
  { key: 'any', label: 'Dowolnie', value: undefined },
  { key: 'yes', label: 'Tak', value: true },
  { key: 'no', label: 'Nie', value: false },
];

/** Jeden filtr w wyszukiwarce jako osobna sekcja `Form`; nieznane typy zwracają null. */
export function SearchFilterField({ filter, value, onChange, error }: ComponentProps<typeof AndroidSearchFilterField>) {
  const { definition } = filter;
  switch (definition.type) {
    case 'select': {
      const selected = Array.isArray(value) ? value : [];
      return (
        <Section title={filter.name} footer={<Supporting error={error} />}>
          {definition.options.map((option) => {
            const isSelected = selected.includes(option);
            return (
              <NavigationRow
                key={option}
                title={option}
                selected={isSelected}
                onPress={() =>
                  onChange(isSelected ? selected.filter((item) => item !== option) : [...selected, option])
                }
              />
            );
          })}
        </Section>
      );
    }
    case 'range':
      return (
        <MinMaxField
          label={filter.name}
          unit={definition.unit ?? undefined}
          hint={rangeHint(definition.min, definition.max, definition.unit)}
          value={value !== undefined && typeof value === 'object' && !Array.isArray(value) ? value : EMPTY_MIN_MAX}
          onChange={onChange}
          error={error}
        />
      );
    case 'boolean':
      return (
        <Section title={filter.name} footer={<Supporting error={error} />}>
          <Picker
            label={filter.name}
            selection={BOOLEAN_OPTIONS.find((option) => option.value === value)?.key ?? 'any'}
            onSelectionChange={(key: string) => onChange(BOOLEAN_OPTIONS.find((option) => option.key === key)?.value)}
            modifiers={[pickerStyle('segmented')]}
          >
            {BOOLEAN_OPTIONS.map((option) => (
              <Text key={option.key} modifiers={[tag(option.key)]}>{option.label}</Text>
            ))}
          </Picker>
        </Section>
      );
    default:
      return null;
  }
}

/** Sekcja z polami „Od” i „Do” (cena i filtry typu `range`). */
export function MinMaxField({ label, unit, hint, value, onChange, error }: ComponentProps<typeof AndroidMinMaxField>) {
  return (
    <Section title={label} footer={<Supporting error={error} hint={hint} />}>
      <HStack spacing={16}>
        <FormTextField
          label="Od"
          unit={unit}
          initialValue={value.min}
          keyboard="numbers-and-punctuation"
          onChange={(text) => onChange({ ...value, min: text })}
        />
        <FormTextField
          label="Do"
          unit={unit}
          initialValue={value.max}
          keyboard="numbers-and-punctuation"
          onChange={(text) => onChange({ ...value, max: text })}
        />
      </HStack>
    </Section>
  );
}
