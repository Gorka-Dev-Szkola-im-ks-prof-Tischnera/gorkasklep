import { Picker, Text, VStack } from '@expo/ui/swift-ui';
import { disabled, pickerStyle, tag } from '@expo/ui/swift-ui/modifiers';
import type { DropdownOption } from './DropdownField';
import { Supporting } from '@/components/swiftui';

type Props<T> = {
  label: string;
  options: DropdownOption<T>[];
  selectedLabel: string;
  onSelect: (value: T) => void;
  enabled?: boolean;
  error?: string;
  hint?: string;
};

const NONE = 'none';

/** Wiersz formularza z natywnym menu wyboru. Renderuj wewnątrz `Form`. */
export function DropdownField<T>({ label, options, selectedLabel, onSelect, enabled = true, error, hint }: Props<T>) {
  // Wartości opcji mogą być dowolnego typu, a `tag` przyjmuje tylko tekst i liczby: wybieramy po indeksie.
  const selected = options.findIndex((option) => option.label === selectedLabel);
  return (
    <VStack alignment="leading" spacing={4}>
      <Picker
        label={label}
        selection={selected === -1 ? NONE : String(selected)}
        onSelectionChange={(key: string) => {
          const option = key === NONE ? undefined : options[Number(key)];
          if (option) onSelect(option.value);
        }}
        modifiers={[pickerStyle('menu'), disabled(!enabled || options.length === 0)]}
      >
        {selected === -1 && <Text modifiers={[tag(NONE)]}>Wybierz</Text>}
        {options.map((option, index) => (
          <Text key={`${index}:${option.label}`} modifiers={[tag(String(index))]}>
            {option.label}
          </Text>
        ))}
      </Picker>
      <Supporting error={error} hint={hint} />
    </VStack>
  );
}
