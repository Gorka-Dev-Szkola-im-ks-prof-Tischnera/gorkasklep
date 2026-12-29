import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getErrorDetail } from '@/api/accountBlock';
import { getErrorMessage } from '@/api/client';
import { fetchListing, supportedFilters, type Category, type FilterValue, type ListingDetails } from '@/api/listings';
import { GlassSurface } from '@/components/GlassSurface';
import { MoreMenu } from '@/components/MoreMenu';
import { CenteredMessage } from '@/components/CenteredMessage';
import { ContactButton } from '@/components/chat/ContactButton';
import { AuthorRow } from '@/components/listing/AuthorRow';
import { FavoriteButton } from '@/components/listing/FavoriteButton';
import { formatPrice, formatServerDate } from '@/components/listing/listingFormat';
import { FullscreenGallery, PhotoGallery } from '@/components/listing/PhotoGallery';
import { StatusBadge } from '@/components/listing/StatusBadge';
import { findPath, formatNumberInput, resolvePath } from '@/components/listing/useListingForm';
import { useListingCategories } from '@/hooks/useListingCategories';
import { useScreenLayout } from '@/hooks/useScreenLayout';
import { translate, useT, type Translate } from '@/i18n';
import { layout, spacing, useAppTheme } from '@/theme';

/** Nazwa i wartość filtrów do pokazania; filtry spoza definicji kategorii są pomijane. */
function describeFilters(listing: ListingDetails, category: Category | undefined, t: Translate) {
  const format = (value: FilterValue, unit?: string | null) => {
    if (typeof value === 'boolean') return value ? t('common.yes') : t('common.no');
    const text = typeof value === 'number' ? formatNumberInput(value, t) : value;
    return unit ? `${text} ${unit}` : text;
  };
  const known = category ? supportedFilters(category) : [];
  return listing.filters.flatMap(({ filter_id, value }) => {
    const filter = known.find((item) => item.id === filter_id);
    if (!filter) return [];
    const unit = filter.definition.type === 'range' ? filter.definition.unit : undefined;
    return [{ id: filter_id, name: filter.name, value: format(value, unit), isText: typeof value === 'string' }];
  });
}

export default function ListingScreen() {
  const t = useT();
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
              ? translate('listing.unavailable')
              : getErrorMessage(err, translate('listing.loadFailed')),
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
      <CenteredMessage fullScreen message={error.message} action={{ label: t('common.back'), onPress: leave }} />
    ) : (
      <CenteredMessage fullScreen isError message={error.message} action={{ label: t('common.retry'), onPress: retry }} />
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
  const t = useT();
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width, height, left, right, isSplit } = useScreenLayout();
  const [photoIndex, setPhotoIndex] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  // Kategorie są tylko dodatkiem: bez nich (ładowanie, błąd) ogłoszenie i tak się pokaże.
  const { categories } = useListingCategories();
  const categoryPath = resolvePath(categories, findPath(categories, listing.category_id));
  const filters = describeFilters(listing, categoryPath.at(-1), t);
  // Najważniejsze cechy pod tytułem, np. „jak nowy · matematyka”. Same liczby (np. klasa „2”) bez nazwy
  // nic nie mówią, więc są tylko na pełnej liście niżej.
  const highlights = filters
    .flatMap(({ value, isText }) => (isText && /\p{L}/u.test(value) ? [value] : []))
    .join(' · ');
  const details = [
    ...filters,
    { id: 'category', name: t('listing.category'), value: categoryPath.map((category) => category.name).join(' › ') },
    { id: 'created', name: t('listing.addedOn'), value: formatServerDate(listing.created_at, t) },
  ].filter((item) => item.value);

  // W dwóch panelach zdjęcia zajmują lewą połowę, więc zgięcie wypada między nimi a opisem.
  const paneWidth = isSplit ? Math.round(width / 2) : width;
  // W jednej kolumnie pionowy kadr, ale tak, żeby tytuł i cena były widoczne bez przewijania.
  const stackedHeight = Math.min(width * 1.25, height * 0.55) * (listing.images.length === 0 ? 0.6 : 1);
  const photos = (
    // Bez stałej szerokości pozioma lista zdjęć rozpycha się w wierszu i spycha opis z ekranu.
    <View style={{ width: paneWidth }}>
      <PhotoGallery
        images={listing.images}
        width={paneWidth}
        height={isSplit ? height : Math.round(stackedHeight)}
        index={photoIndex}
        onIndexChange={setPhotoIndex}
        onPress={() => setFullscreen(true)}
      />
      <GlassSurface
        interactive
        style={{
          position: 'absolute',
          right: 12 + (isSplit ? 0 : right),
          bottom: 12 + (isSplit ? insets.bottom : 0),
          borderRadius: 24,
          backgroundColor: colors.surfaceContainer,
          elevation: 2,
        }}
      >
        <FavoriteButton listing={listing} />
      </GlassSurface>
    </View>
  );
  // W dwóch panelach lewy margines należy do zdjęć.
  const sides = { paddingLeft: isSplit ? 0 : left, paddingRight: right };

  return (
    <View style={[layout.screen, { flexDirection: 'row', backgroundColor: colors.background }]}>
      {!listing.is_mine && (
        <Stack.Screen
          options={{
            headerRight: () => (
              <MoreMenu
                actions={[
                  {
                    label: t('report.title'),
                    onPress: () => router.push({ pathname: '/report', params: { type: 'listing', id: listing.id } }),
                  },
                ]}
              />
            ),
          }}
        />
      )}
      <FullscreenGallery
        images={listing.images}
        startIndex={photoIndex}
        visible={fullscreen}
        onClose={() => setFullscreen(false)}
      />
      {isSplit && photos}
      <View style={[layout.screen, { paddingBottom: insets.bottom }]}>
        <ScrollView
          style={layout.screen}
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={{ paddingBottom: spacing.large }}
        >
          {!isSplit && photos}
          <View style={sides}>
            <View style={{ padding: 16, gap: 6 }}>
              {listing.is_mine && listing.status !== 'accepted' && <StatusBadge status={listing.status} />}
              <Text accessibilityRole="header" style={{ fontSize: 20, lineHeight: 26, color: colors.onBackground }}>
                {listing.name}
              </Text>
              {highlights !== '' && <Text style={{ fontSize: 14, color: colors.onSurfaceVariant }}>{highlights}</Text>}
              <Text style={{ fontSize: 24, fontWeight: '700', color: colors.primary }}>{formatPrice(listing.price, t)}</Text>
            </View>

            <Divider />
            <AuthorRow listing={listing} />
            <Divider />

            {listing.description && (
              <View style={{ padding: 16, gap: spacing.small }}>
                <SectionTitle>{t('listing.description')}</SectionTitle>
                <Text selectable style={{ fontSize: 16, lineHeight: 24, color: colors.onBackground }}>
                  {listing.description}
                </Text>
              </View>
            )}

            <View style={{ paddingHorizontal: 16, paddingTop: listing.description ? spacing.small : 16 }}>
              <SectionTitle>{t('listing.details')}</SectionTitle>
              {details.map((item, index) => (
                <View
                  key={item.id}
                  accessible
                  style={{
                    flexDirection: 'row',
                    gap: spacing.medium,
                    paddingVertical: spacing.medium,
                    borderTopWidth: index === 0 ? 0 : StyleSheet.hairlineWidth,
                    borderTopColor: colors.outlineVariant,
                  }}
                >
                  <Text style={{ flex: 2, fontSize: 15, color: colors.onSurfaceVariant }}>{item.name}</Text>
                  <Text style={{ flex: 3, fontSize: 15, textAlign: 'right', color: colors.onBackground }}>{item.value}</Text>
                </View>
              ))}
            </View>
          </View>
        </ScrollView>
        {!listing.is_mine && (
          <View
            style={{
              paddingLeft: sides.paddingLeft + 16,
              paddingRight: sides.paddingRight + 16,
              paddingVertical: spacing.small,
              backgroundColor: colors.surfaceContainerLow,
            }}
          >
            <ContactButton listing={listing} />
          </View>
        )}
      </View>
    </View>
  );
}

function SectionTitle({ children }: { children: string }) {
  const { colors } = useAppTheme();
  return (
    <Text accessibilityRole="header" style={{ fontSize: 16, fontWeight: '600', color: colors.onBackground }}>
      {children}
    </Text>
  );
}

/** Pas oddzielający sekcje. */
function Divider() {
  const { colors } = useAppTheme();
  return <View style={{ height: 8, backgroundColor: colors.surfaceContainerLow }} />;
}
