import { Section } from '@expo/ui/swift-ui';
import type { ComponentProps } from 'react';

import { FormButton, FormTextField } from '@/components/swiftui';
import { DropdownField } from './DropdownField';
import { FilterField } from './FilterField';
import type { ListingFields as AndroidListingFields } from './ListingFields';
import { DESCRIPTION_MAX, NAME_MAX } from './useListingForm';

/** Sekcje pól ogłoszenia wspólne dla dodawania i edycji. Renderuj wewnątrz `Form`. */
export function ListingFields({
  form, enabled, categoriesLoading, categoriesError, onReloadCategories,
}: ComponentProps<typeof AndroidListingFields>) {
  const { errors } = form;
  return (
    <>
      <Section title="Ogłoszenie">
        <FormTextField
          label="Tytuł ogłoszenia"
          initialValue={form.name}
          maxLength={NAME_MAX}
          enabled={enabled}
          error={errors.name}
          hint={`${form.name.length}/${NAME_MAX}`}
          onChange={form.setName}
        />
        <FormTextField
          label="Cena"
          unit="zł"
          initialValue={form.price}
          keyboard="decimal-pad"
          enabled={enabled}
          error={errors.price}
          onChange={form.setPrice}
        />
      </Section>

      <Section title="Kategoria">
        {form.levels.map((level, index) => {
          const isLast = index === form.levels.length - 1;
          // Błąd kategorii pokazujemy przy ostatnim poziomie, który trzeba wybrać.
          const levelError = isLast
            ? (errors.category ?? (index === 0 ? (categoriesError ?? undefined) : undefined))
            : undefined;
          return (
            <DropdownField
              key={level.parent?.id ?? 'root'}
              label={index === 0 ? 'Kategoria' : 'Podkategoria'}
              options={level.options.map((category) => ({ value: category.id, label: category.name }))}
              selectedLabel={form.nodes[index]?.name ?? ''}
              onSelect={(id) => form.selectCategory(index, id)}
              enabled={enabled && !categoriesLoading}
              error={levelError}
              hint={index === 0 && categoriesLoading ? 'Ładowanie kategorii…' : undefined}
            />
          );
        })}
        {categoriesError && !categoriesLoading && (
          <FormButton kind="plain" label="Pobierz kategorie ponownie" onPress={onReloadCategories} />
        )}
      </Section>

      {form.filters.length > 0 && (
        <Section title="Szczegóły (opcjonalnie)">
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

      <Section title="Opis (opcjonalnie)">
        <FormTextField
          multiline
          label="Opisz przedmiot"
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
