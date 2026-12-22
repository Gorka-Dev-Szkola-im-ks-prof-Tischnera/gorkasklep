import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getErrorDetail } from '@/api/accountBlock';
import { getErrorMessage } from '@/api/client';
import { fetchListing, mediaUrl, type Category, type FilterValue, type ListingDetails } from '@/api/listings';
import { CenteredMessage } from '@/components/CenteredMessage';
import { FavoriteButton } from '@/components/listing/FavoriteButton';
import { formatPrice, formatServerDate } from '@/components/listing/listingFormat';
import { StatusBadge } from '@/components/listing/StatusBadge';
import { findPath, formatNumberInput, resolvePath } from '@/components/listing/useListingForm';
import { useListingCategories } from '@/hooks/useListingCategories';
import { layout, spacing, useAppTheme } from '@/theme';

/** Nazwa i wartość filtrów do pokazania; filtry spoza definicji kategorii są pomijane. */
function describeFilters(listing: ListingDetails, category: Category | undefined) {
  const format = (value: FilterValue, unit?: string | null) => {
    if (typeof value === 'boolean') return value ? 'Tak' : 'Nie';
    const text = typeof value === 'number' ? formatNumberInput(value) : value;
    return unit ? `${text} ${unit}` : text;
  };
  return listing.filters.flatMap(({ filter_id, value }) => {
    const filter = category?.filters.find((item) => item.id === filter_id);
    if (!filter) return [];
    const unit = filter.definition.type === 'range' ? filter.definition.unit : undefined;
    return [{ id: filter_id, name: filter.name, value: format(value, unit) }];
  });
}

export default function ListingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const [listing, setListing] = useState<ListingDetails | null>(null);
  const [error, setError] = useState<{ message: string; missing: boolean } | null>(null);

  // Stan zmieniamy dopiero w callbackach odpowiedzi.
  const load = useCallback(
    () =>
      fetchListing(id)
        .then(setListing)
        .catch((err: unknown) => {
          const missing = getErrorDetail(err)?.code === 'LISTING_NOT_FOUND';
          setError({
            missing,
            message: missing
              ? 'To ogłoszenie nie jest teraz dostępne. Mogło zostać usunięte albo czeka na weryfikację.'
              : getErrorMessage(err, 'Nie udało się pobrać ogłoszenia'),
          });
        }),
    [id],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const retry = () => {
    setError(null);
    void load();
  };
  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  if (error) {
    return error.missing ? (
      <CenteredMessage message={error.message} action={{ label: 'Wróć', onPress: leave }} />
    ) : (
      <CenteredMessage isError message={error.message} action={{ label: 'Spróbuj ponownie', onPress: retry }} />
    );
  }
  if (!listing) {
    return (
      <View style={[layout.screen, layout.centeredContent, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  return <ListingContent listing={listing} />;
}

function ListingContent({ listing }: { listing: ListingDetails }) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  // Kategorie są tylko dodatkiem: bez nich (ładowanie, błąd) ogłoszenie i tak się pokaże.
  const { categories } = useListingCategories();
  const categoryPath = resolvePath(categories, findPath(categories, listing.category_id));
  const filters = describeFilters(listing, categoryPath.at(-1));

  return (
    <ScrollView
      style={[layout.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingBottom: insets.bottom + spacing.large }}
    >
      <Gallery images={listing.images} />

      <View style={{ paddingHorizontal: spacing.large, paddingTop: spacing.medium, gap: spacing.medium }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '600', color: colors.onBackground }}>
              {listing.name}
            </Text>
            <Text style={{ fontSize: 20, color: colors.primary }}>{formatPrice(listing.price)}</Text>
          </View>
          <FavoriteButton listing={listing} />
        </View>

        {listing.is_mine && (
          <View style={{ gap: 4 }}>
            {listing.status !== 'accepted' && <StatusBadge status={listing.status} />}
            <Text style={{ color: colors.onSurfaceVariant }}>
              To Twoje ogłoszenie. Znajdziesz je w Ustawieniach → Moje ogłoszenia.
            </Text>
          </View>
        )}

        <Text style={{ color: colors.onSurfaceVariant }}>
          {categoryPath.map((category) => category.name).join(' › ')}
          {categoryPath.length > 0 ? '\n' : ''}
          Dodano {formatServerDate(listing.created_at)}
        </Text>

        {filters.map((filter) => (
          <View key={filter.id} accessible style={{ flexDirection: 'row', gap: spacing.medium }}>
            <Text style={{ flex: 1, fontSize: 16, color: colors.onSurfaceVariant }}>{filter.name}</Text>
            <Text style={{ flex: 1, fontSize: 16, color: colors.onBackground }}>{filter.value}</Text>
          </View>
        ))}

        {listing.description && (
          <Text selectable style={{ fontSize: 16, lineHeight: 24, color: colors.onBackground }}>
            {listing.description}
          </Text>
        )}
      </View>
    </ScrollView>
  );
}

/** Zdjęcia przewijane w bok, po jednym na szerokość ekranu. */
function Gallery({ images }: { images: ListingDetails['images'] }) {
  const { colors } = useAppTheme();
  const { width } = useWindowDimensions();
  const height = Math.round(width * 0.75);

  if (images.length === 0) {
    return (
      <View style={{ height, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceVariant }}>
        <Ionicons name="image-outline" size={48} color={colors.onSurfaceVariant} />
      </View>
    );
  }
  return (
    <FlatList
      horizontal
      pagingEnabled
      showsHorizontalScrollIndicator={images.length > 1}
      data={images}
      keyExtractor={(image) => image.url}
      renderItem={({ item, index }) => (
        <Image
          source={{ uri: mediaUrl(item.url) }}
          contentFit="contain"
          transition={150}
          accessibilityLabel={`Zdjęcie ${index + 1} z ${images.length}`}
          style={{ width, height, backgroundColor: colors.surfaceVariant }}
        />
      )}
    />
  );
}
