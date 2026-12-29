import { Section } from '@expo/ui/swift-ui';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import type { Category, ListingSort } from '@/api/listings';
import { CenteredMessage } from '@/components/CenteredMessage';
import { DropdownField } from '@/components/listing/DropdownField';
import { MinMaxField, SearchFilterField } from '@/components/listing/SearchFilterField';
import { useSearchFilterForm } from '@/components/listing/useSearchFilterForm';
import { FormActions, FormButton, FormScreen, Note } from '@/components/swiftui';
import { useListingCategories } from '@/hooks/useListingCategories';
import { EMPTY_CRITERIA, setSearchCriteria, useSearchCriteria } from '@/hooks/useSearchCriteria';
import { useT, type PlainMessageKey } from '@/i18n';
import { layout, useAppTheme } from '@/theme';

const SORT_OPTIONS: { value: ListingSort; labelKey: PlainMessageKey }[] = [
  { value: 'newest', labelKey: 'search.newest' },
  { value: 'price_asc', labelKey: 'search.priceAsc' },
  { value: 'price_desc', labelKey: 'search.priceDesc' },
];

export default function SearchFiltersScreen() {
  const t = useT();
  const { colors } = useAppTheme();
  const { categories, loading, error, reload } = useListingCategories();
  const criteria = useSearchCriteria();
  const [form, setForm] = useState({ initial: criteria, resets: 0 });

  if (loading) {
    return (
      <View style={[layout.screen, layout.centeredContent, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (error) {
    return (
      <CenteredMessage fullScreen isError message={error} action={{ label: t('common.retry'), onPress: () => void reload() }} />
    );
  }
  return (
    <FiltersForm
      // Pola tekstowe są niekontrolowane: „Wyczyść” tworzy formularz od nowa.
      key={form.resets}
      categories={categories}
      initial={form.initial}
      onClear={() => setForm({ initial: EMPTY_CRITERIA, resets: form.resets + 1 })}
    />
  );
}

function FiltersForm({ categories, initial, onClear }: {
  categories: Category[];
  initial: typeof EMPTY_CRITERIA;
  onClear: () => void;
}) {
  const t = useT();
  const form = useSearchFilterForm(categories, initial);
  const sortOptions = SORT_OPTIONS.map(({ value, labelKey }) => ({ value, label: t(labelKey) }));

  const apply = () => {
    const criteria = form.validate();
    if (!criteria) return;
    setSearchCriteria(criteria);
    if (router.canGoBack()) router.back();
    else router.replace('/search');
  };

  return (
    <FormScreen>
      <Section
        footer={
          form.filters.length === 0 &&
          form.nodes.length === 0 && <Note>{t('search.chooseCategory')}</Note>
        }
      >
        <DropdownField
          label={t('search.sort')}
          options={sortOptions}
          selectedLabel={sortOptions.find((option) => option.value === form.sort)?.label ?? ''}
          onSelect={form.setSort}
        />
        {form.levels.map((level, index) => {
          const anyLabel = level.parent ? t('search.allIn', { name: level.parent.name }) : t('search.allCategories');
          return (
            <DropdownField<number | undefined>
              key={level.parent?.id ?? 'root'}
              label={index === 0 ? t('listing.category') : t('listing.subcategory')}
              options={[
                { value: undefined, label: anyLabel },
                ...level.options.map((category) => ({ value: category.id, label: category.name })),
              ]}
              selectedLabel={form.nodes[index]?.name ?? anyLabel}
              onSelect={(id) => form.selectCategory(index, id)}
            />
          );
        })}
      </Section>
      <MinMaxField label={t('listing.price')} unit="zł" value={form.price} onChange={form.setPrice} error={form.errors.price} />
      {form.filters.map((filter) => (
        <SearchFilterField
          key={filter.id}
          filter={filter}
          value={form.filterValues[filter.id]}
          onChange={(value) => form.setFilter(filter.id, value)}
          error={form.errors[`filter:${filter.id}`]}
        />
      ))}
      <FormActions>
        <FormButton label={t('search.show')} onPress={apply} />
        <FormButton kind="glass" label={t('search.clear')} onPress={onClear} />
      </FormActions>
    </FormScreen>
  );
}
