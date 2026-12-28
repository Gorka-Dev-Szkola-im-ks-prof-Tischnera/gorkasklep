import { Section } from '@expo/ui/swift-ui';
import type { ComponentProps } from 'react';

import { FormButton, FormTextField } from '@/components/swiftui';
import { useT } from '@/i18n';
import { DropdownField } from './DropdownField';
import { FilterField } from './FilterField';
import type { ListingFields as AndroidListingFields } from './ListingFields';
import { DESCRIPTION_MAX, NAME_MAX } from './useListingForm';

/** Sekcje pól ogłoszenia wspólne dla dodawania i edycji. Renderuj wewnątrz `Form`. */
export function ListingFields({
  form, enabled, categoriesLoading, categoriesError, onReloadCategories,
}: ComponentProps<typeof AndroidListingFields>) {
  const t = useT();
  const { errors } = form;
  return (
    <>
      <Section title={t('listing.listing')}>
        <FormTextField
          label={t('listing.title')}
          initialValue={form.name}
          maxLength={NAME_MAX}
          enabled={enabled}
          error={errors.name}
          hint={`${form.name.length}/${NAME_MAX}`}
          onChange={form.setName}
        />
        <FormTextField
          label={t('listing.price')}
          unit="zł"
          initialValue={form.price}
          keyboard="decimal-pad"
          enabled={enabled}
          error={errors.price}
          onChange={form.setPrice}
        />
      </Section>

      <Section title={t('listing.category')}>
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
          <FormButton kind="plain" label={t('listing.categoriesReload')} onPress={onReloadCategories} />
        )}
      </Section>

      {form.filters.length > 0 && (
        <Section title={t('listing.detailsOptional')}>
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
        </Section>
      )}

      <Section title={t('listing.descriptionOptional')}>
        <FormTextField
          multiline
          label={t('listing.describeItem')}
          initialValue={form.description}
          maxLength={DESCRIPTION_MAX}
          enabled={enabled}
          error={errors.description}
          hint={`${form.description.length}/${DESCRIPTION_MAX}`}
          onChange={form.setDescription}
        />
      </Section>
    </>
  );
}
