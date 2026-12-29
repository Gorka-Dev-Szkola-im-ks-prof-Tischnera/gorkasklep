import { Ionicons } from '@expo/vector-icons';
import { Pressable } from 'react-native';

import { setFavorite } from '@/api/favorites';
import { useIsFavorite } from '@/hooks/useFavorites';
import { useT } from '@/i18n';
import { useAppTheme } from '@/theme';

type Props = {
  listing: { id: string; name: string; is_favorite: boolean };
  /** Tło niepolubionego: `field` na karcie, `card` tam, gdzie przycisk wystaje poza nią. */
  tone?: 'card' | 'field';
};

/** Okrągłe serduszko. Nie umieszczaj go wewnątrz innego `Pressable`: czytnik ekranu nie widziałby go osobno. */
export function FavoriteButton({ listing, tone = 'field' }: Props) {
  const t = useT();
  const { colors } = useAppTheme();
  const favorite = useIsFavorite(listing.id, listing.is_favorite);
  return (
    <Pressable
      onPress={() => setFavorite(listing.id, !favorite)}
      accessibilityRole="button"
      accessibilityState={{ selected: favorite }}
      accessibilityLabel={favorite ? t('favorites.remove', { name: listing.name }) : t('favorites.add', { name: listing.name })}
      style={({ pressed }) => ({
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: favorite ? colors.primary : colors[tone],
        transform: [{ scale: pressed ? 0.92 : 1 }],
      })}
    >
      <Ionicons
        name={favorite ? 'heart' : 'heart-outline'}
        size={23}
        color={favorite ? colors.onPrimary : colors.onSurface}
      />
    </Pressable>
  );
}
