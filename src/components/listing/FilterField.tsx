import { Column, OutlinedTextField, Row, Switch, Text, useNativeState } from '@expo/ui/jetpack-compose';
import { fillMaxWidth, weight } from '@expo/ui/jetpack-compose/modifiers';
import type { CategoryFilter } from '@/api/listings';
import { typography, useAppTheme } from '@/theme';
import { DropdownField } from './DropdownField';

/** Wartość w formularzu: `range` trzyma surowy tekst z pola (walidowany przy wysyłce). */
export type FilterInput = string | boolean;

type Props = {
  filter: CategoryFilter;
  value: FilterInput | undefined;
  /** `undefined` = filtr nieustawiony (nie zostanie wysłany). */
  onChange: (value: FilterInput | undefined) => void;
  error?: string;
  enabled?: boolean;
};

const NOT_SET = 'Nie wybrano';

/** Tekst zakresu, np. „Od 20 do 50 EU”. */
export function rangeHint(min?: number | null, max?: number | null, unit?: string | null): string | undefined {
  const suffix = unit ? ` ${unit}` : '';
  if (min != null && max != null) return `Od ${min} do ${max}${suffix}`;
  if (min != null) return `Minimum ${min}${suffix}`;
  if (max != null) return `Maksimum ${max}${suffix}`;
  return undefined;
}

/** Pole jednego filtra kategorii. Renderuj wewnątrz `Host`; nieznane typy zwracają null. */
export function FilterField({ filter, value, onChange, error, enabled = true }: Props) {
  const { definition } = filter;
  switch (definition.type) {
    case 'select':
      return (
        <DropdownField<string | undefined>
          label={filter.name}
          selectedLabel={typeof value === 'string' ? value : ''}
          options={[
            { value: undefined, label: NOT_SET },
            ...definition.options.map((option) => ({ value: option, label: option })),
          ]}
          onSelect={onChange}
          error={error}
          enabled={enabled}
        />
      );
    case 'range':
      return (
        <RangeField
          label={filter.name}
          value={typeof value === 'string' ? value : ''}
          onChange={(text) => onChange(text.trim() ? text : undefined)}
          unit={definition.unit ?? undefined}
          hint={rangeHint(definition.min, definition.max, definition.unit)}
          error={error}
          enabled={enabled}
        />
      );
    case 'boolean':
      return (
        <BooleanField
          label={filter.name}
          value={typeof value === 'boolean' ? value : false}
          onChange={onChange}
          error={error}
          enabled={enabled}
        />
      );
    default:
      return null;
  }
}

function RangeField({ label, value, onChange, unit, hint, error, enabled }: {
  label: string;
  value: string;
  onChange: (text: string) => void;
  unit?: string;
  hint?: string;
  error?: string;
  enabled: boolean;
}) {
  const { colors } = useAppTheme();
  // Wartość początkowa z formularza (np. po powrocie do tej samej kategorii).
  const text = useNativeState(value);
  const supporting = error ?? hint;

  return (
    <OutlinedTextField
      singleLine
      value={text}
      enabled={enabled}
      isError={!!error}
      modifiers={[fillMaxWidth()]}
      keyboardOptions={{ keyboardType: 'decimal', imeAction: 'next' }}
      onValueChange={onChange}
    >
      <OutlinedTextField.Label><Text>{label}</Text></OutlinedTextField.Label>
      {unit && (
        <OutlinedTextField.Suffix><Text>{unit}</Text></OutlinedTextField.Suffix>
      )}
      {supporting && (
        <OutlinedTextField.SupportingText>
          <Text color={error ? colors.error : colors.onSurfaceVariant}>{supporting}</Text>
        </OutlinedTextField.SupportingText>
      )}
    </OutlinedTextField>
  );
}

function BooleanField({ label, value, onChange, error, enabled }: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
  error?: string;
  enabled: boolean;
}) {
  const { colors } = useAppTheme();
  return (
    <Column modifiers={[fillMaxWidth()]}>
      <Row verticalAlignment="center" modifiers={[fillMaxWidth()]}>
        <Text style={typography.body} modifiers={[weight(1)]}>{label}</Text>
        <Switch value={value} enabled={enabled} onCheckedChange={onChange} />
      </Row>
      {error && <Text color={colors.error}>{error}</Text>}
    </Column>
  );
}
