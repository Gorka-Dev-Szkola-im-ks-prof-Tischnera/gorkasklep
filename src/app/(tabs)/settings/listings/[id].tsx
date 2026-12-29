import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { getErrorMessage } from '@/api/client';
import { fetchListing, type ListingDetails } from '@/api/listings';
import { CenteredMessage } from '@/components/CenteredMessage';
import { EditListingForm } from '@/components/listing/EditListingForm';
import { useListingCategories } from '@/hooks/useListingCategories';
import { translate, useT } from '@/i18n';
import { layout, useAppTheme } from '@/theme';

/** Wczytuje ogłoszenie i kategorie, a potem pokazuje formularz z ich wartościami. */
export default function EditListingScreen() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useAppTheme();
  const categories = useListingCategories();
  const [listing, setListing] = useState<ListingDetails | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Stan zmieniamy dopiero w callbackach odpowiedzi.
  const fetchDetails = useCallback(
    () =>
      fetchListing(id)
        .then(setListing)
        .catch((err: unknown) => setError(getErrorMessage(err, translate('listing.loadFailed')))),
    [id],
  );

  useEffect(() => {
    void fetchDetails();
  }, [fetchDetails]);

  const load = () => {
    setError(null);
    void fetchDetails();
  };

  // Ponowne pobranie kategorii w trakcie edycji nie może zdjąć formularza, bo przepadłyby zmiany.
  const hasCategories = categories.categories.length > 0;
  if (error || (categories.error && !categories.loading && !hasCategories)) {
    return (
      <CenteredMessage
        fullScreen
        isError
        message={error ?? categories.error ?? ''}
        action={{
          label: t('common.retry'),
          onPress: () => {
            if (error) load();
            if (categories.error) void categories.reload();
          },
        }}
      />
    );
  }
  if (!listing || (categories.loading && !hasCategories)) {
    return (
      <View style={[layout.screen, layout.centeredContent, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (!listing.is_mine) {
    return <CenteredMessage fullScreen message={t('listing.onlyOwn')} />;
  }
  return <EditListingForm listing={listing} categories={categories} />;
}
