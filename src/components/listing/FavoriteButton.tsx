import { Ionicons } from '@expo/vector-icons';
import { Pressable } from 'react-native';

import { setFavorite } from '@/api/favorites';
import { useIsFavorite } from '@/hooks/useFavorites';
import { useAppTheme } from '@/theme';

type Props = { listing: { id: string; name: string; is_favorite: boolean } };

/** Serduszko. Nie umieszczaj go wewnątrz innego `Pressable`: czytnik ekranu nie widziałby go osobno. */
export function FavoriteButton({ listing }: Props) {
  const { colors } = useAppTheme();
  const favorite = useIsFavorite(listing.id, listing.is_favorite);
  return (
    <Pressable
      onPress={() => setFavorite(listing.id, !favorite)}
      accessibilityRole="button"
      accessibilityLabel={favorite ? `Usuń z polubionych: ${listing.name}` : `Dodaj do polubionych: ${listing.name}`}
      android_ripple={{ color: colors.outlineVariant, borderless: true, radius: 24 }}
      style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
    >
      <Ionicons
        name={favorite ? 'heart' : 'heart-outline'}
        size={24}
        color={favorite ? colors.error : colors.onSurfaceVariant}
      />
    </Pressable>
  );
}
