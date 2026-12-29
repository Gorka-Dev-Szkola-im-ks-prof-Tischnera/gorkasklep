import { Image } from 'expo-image';
import { Pressable, ScrollView } from 'react-native';

import type { Category } from '@/api/listings';
import { Bloom } from '@/components/Bloom';
import { Text } from '@/components/Text';
import { useScreenLayout } from '@/hooks/useScreenLayout';
import { categoryLook } from './categoryLook';

/** Kategorie główne przewijane w bok, każda w swoim kolorze i z grafiką wystającą nad kafelek. */
export function CategoryTiles({ categories, onSelect }: { categories: Category[]; onSelect: (category: Category) => void }) {
  const { left, right } = useScreenLayout();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8, paddingLeft: left + 16, paddingRight: right + 16, paddingTop: 34 }}
    >
      {categories.map((category, index) => {
        const { bloom, art } = categoryLook(category.name, index);
        return (
          <Pressable
            key={category.id}
            onPress={() => onSelect(category)}
            accessibilityRole="button"
            style={({ pressed }) => ({ width: 132, opacity: pressed ? 0.85 : 1 })}
          >
            <Bloom
              colors={bloom}
              style={{ height: 148, borderRadius: 28, justifyContent: 'flex-end', padding: 14 }}
            >
              <Text numberOfLines={2} style={{ fontSize: 15, lineHeight: 18, fontWeight: '600', textAlign: 'center', color: 'white' }}>
                {category.name}
              </Text>
            </Bloom>
            {/* Obok tła, a nie w nim, bo tło przycina wszystko do zaokrąglonych rogów. */}
            <Image
              source={art}
              contentFit="contain"
              accessible={false}
              style={{ position: 'absolute', top: -30, alignSelf: 'center', width: 112, height: 116 }}
            />
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
