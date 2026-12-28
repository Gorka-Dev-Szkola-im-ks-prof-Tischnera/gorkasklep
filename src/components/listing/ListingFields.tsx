import { Column, OutlinedTextField, Text, TextButton, useNativeState } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { useT } from '@/i18n';
import { spacing, typography, useAppTheme } from '@/theme';
import { DropdownField } from './DropdownField';
import { FilterField } from './FilterField';
import { DESCRIPTION_MAX, NAME_MAX, type ListingForm } from './useListingForm';

type Props = {
  form: ListingForm;
  enabled: boolean;
  categoriesLoading: boolean;
  categoriesError: string | null;
  onReloadCategories: () => void;
};

/** Pola ogłoszenia wspólne dla dodawania i edycji. Renderuj wewnątrz `Host` (w `Column`). */
export function ListingFields({ form, enabled, categoriesLoading, categoriesError, onReloadCategories }: Props) {
  const t = useT();
  const { colors } = useAppTheme();
  const { errors } = form;
  // Pola są niekontrolowane; wartości początkowe (np. przy edycji) podajemy raz.
  const nameText = useNativeState(form.name);
  const priceText = useNativeState(form.price);
  const descriptionText = useNativeState(form.description);

  return (
    <>
      <OutlinedTextField
        singleLine
        value={nameText}
        enabled={enabled}
        maxLength={NAME_MAX}
        isError={!!errors.name}
        modifiers={[fillMaxWidth()]}
        keyboardOptions={{ capitalization: 'sentences', imeAction: 'next' }}
        onValueChange={form.setName}
      >
        <OutlinedTextField.Label><Text>{t('listing.title')}</Text></OutlinedTextField.Label>
        <OutlinedTextField.SupportingText>
          <Text color={errors.name ? colors.error : colors.onSurfaceVariant}>
            {errors.name ?? `${form.name.length}/${NAME_MAX}`}
          </Text>
        </OutlinedTextField.SupportingText>
      </OutlinedTextField>

      <OutlinedTextField
        singleLine
        value={priceText}
        enabled={enabled}
        isError={!!errors.price}
        modifiers={[fillMaxWidth()]}
        keyboardOptions={{ keyboardType: 'decimal', imeAction: 'next' }}
        onValueChange={form.setPrice}
      >
        <OutlinedTextField.Label><Text>{t('listing.price')}</Text></OutlinedTextField.Label>
        <OutlinedTextField.Suffix><Text>zł</Text></OutlinedTextField.Suffix>
        {errors.price && (
          <OutlinedTextField.SupportingText>
            <Text color={colors.error}>{errors.price}</Text>
          </OutlinedTextField.SupportingText>
        )}
      </OutlinedTextField>

      {form.levels.map((level, index) => {
        const isLast = index === form.levels.length - 1;
        // Błąd kategorii pokazujemy przy ostatnim poziomie, który trzeba wybrać.
        const levelError = isLast
          ? (errors.category ?? (index === 0 ? (categoriesError ?? undefined) : undefined))
          : undefined;
        return (
          <DropdownField
            key={level.parent?.id ?? 'root'}
            label={index === 0 ? t('listing.category') : t('listing.subcategory')}
            options={level.options.map((category) => ({ value: category.id, label: category.name }))}
            selectedLabel={form.nodes[index]?.name ?? ''}
            onSelect={(id) => form.selectCategory(index, id)}
            enabled={enabled && !categoriesLoading}
            error={levelError}
            hint={index === 0 && categoriesLoading ? t('listing.categoriesLoading') : undefined}
          />
        );
      })}
      {categoriesError && !categoriesLoading && (
        <TextButton onClick={onReloadCategories}>
          <Text>{t('listing.categoriesReload')}</Text>
        </TextButton>
      )}

      {form.filters.length > 0 && (
        <Column verticalArrangement={{ spacedBy: spacing.medium }} modifiers={[fillMaxWidth()]}>
          <Text style={typography.body}>{t('listing.detailsOptional')}</Text>
          {form.filters.map((filter) => (
            <FilterField
              key={filter.id}
              filter={filter}
              value={form.filterValues[filter.id]}
              onChange={(value) => form.setFilter(filter.id, value)}
              error={errors[`filter:${filter.id}`]}
              enabled={enabled}
            />
          ))}
        </Column>
      )}

      <OutlinedTextField
        value={descriptionText}
        enabled={enabled}
        minLines={4}
        maxLines={10}
        maxLength={DESCRIPTION_MAX}
        isError={!!errors.description}
        modifiers={[fillMaxWidth()]}
        keyboardOptions={{ capitalization: 'sentences' }}
        onValueChange={form.setDescription}
      >
        <OutlinedTextField.Label><Text>{t('listing.descriptionOptional')}</Text></OutlinedTextField.Label>
        <OutlinedTextField.SupportingText>
          <Text color={errors.description ? colors.error : colors.onSurfaceVariant}>
            {errors.description ?? `${form.description.length}/${DESCRIPTION_MAX}`}
          </Text>
        </OutlinedTextField.SupportingText>
      </OutlinedTextField>
    </>
  );
}
