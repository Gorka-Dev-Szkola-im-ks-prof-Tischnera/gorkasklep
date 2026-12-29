import { Pressable, ScrollView } from 'react-native';

import type { Category } from '@/api/listings';
import { Text } from '@/components/Text';
import { useListingCategories } from '@/hooks/useListingCategories';
import { useScreenLayout } from '@/hooks/useScreenLayout';
import { setSearchCriteria, useSearchCriteria } from '@/hooks/useSearchCriteria';
import { useT } from '@/i18n';
import { useAppTheme } from '@/theme';
import { findPath } from './useListingForm';

/** Szybki wybór kategorii głównej nad wynikami. Podkategorie i filtry są w panelu filtrów. */
export function CategoryChips() {
  const t = useT();
  const { left, right } = useScreenLayout();
  const { categories } = useListingCategories();
  const criteria = useSearchCriteria();
  const selected = criteria.categoryId === undefined ? undefined : findPath(categories, criteria.categoryId)[0];

  // Filtry należą do kategorii, więc przy jej zmianie znikają; cena i sortowanie zostają.
  const select = (category?: Category) =>
    setSearchCriteria({ ...criteria, categoryId: category?.id, filters: undefined });

  if (categories.length === 0) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      style={{ flexGrow: 0 }}
      contentContainerStyle={{ gap: 7, paddingLeft: left + 16, paddingRight: right + 16, paddingVertical: 8 }}
    >
      <Chip label={t('home.all')} selected={criteria.categoryId === undefined} onPress={() => select()} />
      {categories.map((category) => (
        <Chip
          key={category.id}
          label={category.name}
          selected={selected === category.id}
          onPress={() => select(category)}
        />
      ))}
    </ScrollView>
  );
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={{
        minHeight: 44,
        justifyContent: 'center',
        paddingHorizontal: 19,
        borderRadius: 22,
        backgroundColor: selected ? colors.primary : colors.card,
      }}
    >
      <Text style={{ fontSize: 15, fontWeight: '600', color: selected ? colors.onPrimary : colors.onSurface }}>{label}</Text>
    </Pressable>
  );
}
