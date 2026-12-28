import {
  Column,
  FilterChip,
  FlowRow,
  OutlinedTextField,
  Row,
  SegmentedButton,
  SingleChoiceSegmentedButtonRow,
  Text,
  useNativeState,
} from '@expo/ui/jetpack-compose';
import { fillMaxWidth, weight } from '@expo/ui/jetpack-compose/modifiers';

import type { CategoryFilter } from '@/api/listings';
import { useT } from '@/i18n';
import { spacing, typography, useAppTheme } from '@/theme';
import { rangeHint } from './listingFormat';

/** Surowy tekst z pól „od” i „do” (sprawdzany przy „Pokaż wyniki”). */
export type MinMaxInput = { min: string; max: string };

/** Wartość w panelu: `select` = zaznaczone opcje, `range` = tekst z pól, `boolean` = tak/nie. */
export type SearchFilterInput = string[] | MinMaxInput | boolean;

export const EMPTY_MIN_MAX: MinMaxInput = { min: '', max: '' };

type Props = {
  filter: CategoryFilter;
  value: SearchFilterInput | undefined;
  /** `undefined` = dowolna wartość (filtr nie zostanie wysłany). */
  onChange: (value: SearchFilterInput | undefined) => void;
  error?: string;
};

/** Jeden filtr kategorii w wyszukiwarce. Renderuj wewnątrz `Host`; nieznane typy zwracają null. */
export function SearchFilterField({ filter, value, onChange, error }: Props) {
  const t = useT();
  const { definition } = filter;
  switch (definition.type) {
    case 'select': {
      const selected = Array.isArray(value) ? value : [];
      return (
        <FieldGroup label={filter.name} error={error}>
          <FlowRow horizontalArrangement={{ spacedBy: spacing.small }} modifiers={[fillMaxWidth()]}>
            {definition.options.map((option) => {
              const isSelected = selected.includes(option);
              return (
                <FilterChip
                  key={option}
                  selected={isSelected}
                  onClick={() =>
                    onChange(isSelected ? selected.filter((item) => item !== option) : [...selected, option])
                  }
                >
                  <FilterChip.Label><Text>{option}</Text></FilterChip.Label>
                </FilterChip>
              );
            })}
          </FlowRow>
        </FieldGroup>
      );
    }
    case 'range':
      return (
        <MinMaxField
          label={filter.name}
          unit={definition.unit ?? undefined}
          hint={rangeHint(t, definition.min, definition.max, definition.unit)}
          value={value !== undefined && typeof value === 'object' && !Array.isArray(value) ? value : EMPTY_MIN_MAX}
          onChange={onChange}
          error={error}
        />
      );
    case 'boolean':
      return (
        <FieldGroup label={filter.name} error={error}>
          <SingleChoiceSegmentedButtonRow modifiers={[fillMaxWidth()]}>
            {([[t('search.any'), undefined], [t('common.yes'), true], [t('common.no'), false]] as const).map(([label, option]) => (
              <SegmentedButton key={label} selected={value === option} onClick={() => onChange(option)}>
                <SegmentedButton.Label><Text>{label}</Text></SegmentedButton.Label>
              </SegmentedButton>
            ))}
          </SingleChoiceSegmentedButtonRow>
        </FieldGroup>
      );
    default:
      return null;
  }
}

function FieldGroup({ label, hint, error, children }: {
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
}) {
  const { colors } = useAppTheme();
  const supporting = error ?? hint;
  return (
    <Column verticalArrangement={{ spacedBy: spacing.small }} modifiers={[fillMaxWidth()]}>
      <Text color={colors.onSurface} style={typography.body}>{label}</Text>
      {children}
      {supporting && <Text color={error ? colors.error : colors.onSurfaceVariant}>{supporting}</Text>}
    </Column>
  );
}

/** Dwa pola liczbowe „Od” i „Do” (cena i filtry typu `range`). */
export function MinMaxField({ label, unit, hint, value, onChange, error }: {
  label: string;
  unit?: string;
  hint?: string;
  value: MinMaxInput;
  onChange: (value: MinMaxInput) => void;
  error?: string;
}) {
  const t = useT();
  // Pola są niekontrolowane; wartości początkowe podajemy raz.
  const min = useNativeState(value.min);
  const max = useNativeState(value.max);

  return (
    <FieldGroup label={label} hint={hint} error={error}>
      <Row horizontalArrangement={{ spacedBy: spacing.medium }} modifiers={[fillMaxWidth()]}>
        <OutlinedTextField
          singleLine
          value={min}
          isError={!!error}
          modifiers={[weight(1)]}
          keyboardOptions={{ keyboardType: 'decimal', imeAction: 'next' }}
          onValueChange={(text) => onChange({ ...value, min: text })}
        >
          <OutlinedTextField.Label><Text>{t('common.from')}</Text></OutlinedTextField.Label>
          {unit && <OutlinedTextField.Suffix><Text>{unit}</Text></OutlinedTextField.Suffix>}
        </OutlinedTextField>
        <OutlinedTextField
          singleLine
          value={max}
          isError={!!error}
          modifiers={[weight(1)]}
          keyboardOptions={{ keyboardType: 'decimal', imeAction: 'done' }}
          onValueChange={(text) => onChange({ ...value, max: text })}
        >
          <OutlinedTextField.Label><Text>{t('common.to')}</Text></OutlinedTextField.Label>
          {unit && <OutlinedTextField.Suffix><Text>{unit}</Text></OutlinedTextField.Suffix>}
        </OutlinedTextField>
      </Row>
    </FieldGroup>
  );
}
