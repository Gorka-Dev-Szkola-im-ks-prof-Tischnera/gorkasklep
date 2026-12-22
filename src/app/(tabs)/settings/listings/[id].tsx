import {
  Button,
  Column,
  Host,
  Image,
  LinearProgressIndicator,
  OutlinedButton,
  Row,
  Text,
} from '@expo/ui/jetpack-compose';
import { clip, fillMaxWidth, horizontalScroll, Shapes, size } from '@expo/ui/jetpack-compose/modifiers';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { getErrorDetail, parseAccountBlock } from '@/api/accountBlock';
import { getErrorMessage } from '@/api/client';
import {
  deleteListing,
  fetchListing,
  isBeingVerified,
  mediaUrl,
  parseListingError,
  updateListing,
  type FilterValue,
  type ListingDetails,
  type ListingPatch,
} from '@/api/listings';
import { CenteredMessage } from '@/components/CenteredMessage';
import type { FilterInput } from '@/components/listing/FilterField';
import { ListingFields } from '@/components/listing/ListingFields';
import { formatNumberInput, useListingForm, type ListingFormInitial } from '@/components/listing/useListingForm';
import { useListingCategories } from '@/hooks/useListingCategories';
import { layout, spacing, useAppTheme } from '@/theme';

function toInitial(listing: ListingDetails): ListingFormInitial {
  const filters: Record<number, FilterInput> = {};
  for (const { filter_id, value } of listing.filters) {
    // `range` jest w formularzu tekstem, jak w polu do wpisania.
    filters[filter_id] = typeof value === 'number' ? formatNumberInput(value) : value;
  }
  return {
    name: listing.name,
    price: formatNumberInput(listing.price),
    description: listing.description ?? '',
    categoryId: listing.category_id,
    filters,
  };
}

function sameFilters(a: Record<number, FilterValue>, b: Record<number, FilterValue>): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => a[Number(key)] === b[Number(key)]);
}

/** Wczytuje ogłoszenie i kategorie, a potem pokazuje formularz z ich wartościami. */
export default function EditListingScreen() {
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
        .catch((err: unknown) => setError(getErrorMessage(err, 'Nie udało się pobrać ogłoszenia'))),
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
        isError
        message={error ?? categories.error ?? ''}
        action={{
          label: 'Spróbuj ponownie',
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
    return <CenteredMessage message="Możesz edytować tylko własne ogłoszenia." />;
  }
  return <EditListingForm listing={listing} categories={categories} />;
}

function EditListingForm({
  listing,
  categories,
}: {
  listing: ListingDetails;
  categories: ReturnType<typeof useListingCategories>;
}) {
  const { scheme, colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [initial] = useState(() => toInitial(listing));
  const form = useListingForm(categories.categories, initial);
  const [busy, setBusy] = useState<'saving' | 'deleting' | null>(null);
  // Do końca weryfikacji backend odrzuca edycję (409); usuwanie działa zawsze.
  const [beingVerified, setBeingVerified] = useState(() => isBeingVerified(listing.status));
  const lock = useRef(false);

  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/settings/listings');
  };

  const handleNotFound = (error: unknown) => {
    if (getErrorDetail(error)?.code !== 'LISTING_NOT_FOUND') return false;
    Toast.show({ type: 'error', text1: 'Ogłoszenie nie istnieje', text2: 'Mogło zostać usunięte.' });
    leave();
    return true;
  };

  const save = async () => {
    if (lock.current || beingVerified) return;
    const values = form.validate();
    if (!values) return;

    // Wysyłamy tylko to, co się zmieniło; każda zmiana oznacza ponowną weryfikację.
    const patch: ListingPatch = {};
    if (values.name !== listing.name) patch.name = values.name;
    if (Number(values.price) !== listing.price) patch.price = values.price;
    if ((values.description ?? null) !== (listing.description ?? null)) patch.description = values.description ?? null;
    if (values.categoryId !== listing.category_id) patch.category_id = values.categoryId;
    const serverFilters = Object.fromEntries(listing.filters.map((f) => [f.filter_id, f.value]));
    if (patch.category_id !== undefined || !sameFilters(values.filters, serverFilters)) {
      patch.filters = values.filters;
    }
    if (Object.keys(patch).length === 0) {
      Toast.show({ type: 'info', text1: 'Nic nie zmieniono' });
      leave();
      return;
    }

    lock.current = true;
    setBusy('saving');
    try {
      const updated = await updateListing(listing.id, patch);
      Toast.show({
        type: 'success',
        text1: 'Zapisano zmiany',
        text2: updated.status === 'accepted' ? undefined : 'Ogłoszenie czeka na ponowną weryfikację.',
      });
      leave();
    } catch (error) {
      if (parseAccountBlock(error) || handleNotFound(error)) return;
      if (getErrorDetail(error)?.code === 'LISTING_BEING_VERIFIED') {
        // Weryfikacja zaczęła się po otwarciu ekranu (np. po edycji na innym urządzeniu).
        setBeingVerified(true);
        Toast.show({
          type: 'error',
          text1: 'Nie zapisano zmian',
          text2: getErrorMessage(error, 'Ogłoszenie czeka na weryfikację'),
        });
        return;
      }
      const parsed = parseListingError(error, 'Nie udało się zapisać zmian');
      form.showServerError(parsed);
      if (parsed.reloadCategories) {
        const fresh = await categories.reload();
        if (fresh) form.syncCategories(fresh);
      }
    } finally {
      lock.current = false;
      setBusy(null);
    }
  };

  const remove = async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy('deleting');
    try {
      await deleteListing(listing.id);
      Toast.show({ type: 'success', text1: 'Ogłoszenie usunięte' });
      leave();
    } catch (error) {
      if (parseAccountBlock(error) || handleNotFound(error)) return;
      form.setGeneralError(getErrorMessage(error, 'Nie udało się usunąć ogłoszenia'));
    } finally {
      lock.current = false;
      setBusy(null);
    }
  };

  const confirmDelete = () => {
    Alert.alert('Usunąć ogłoszenie?', 'Ogłoszenie zostanie usunięte razem ze zdjęciami. Tego nie da się cofnąć.', [
      { text: 'Anuluj', style: 'cancel' },
      { text: 'Usuń', style: 'destructive', onPress: () => void remove() },
    ]);
  };

  const enabled = busy === null;
  const canEdit = enabled && !beingVerified;

  return (
    <View style={[layout.screen, { backgroundColor: colors.background, paddingBottom: insets.bottom }]}>
      <KeyboardAvoidingView style={layout.screen} behavior="height">
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[layout.screenContent, { paddingTop: spacing.large }]}
        >
          <Host colorScheme={scheme} matchContents={{ vertical: true }} style={layout.fullWidth}>
            <Column verticalArrangement={{ spacedBy: spacing.medium }} modifiers={[fillMaxWidth()]}>
              {listing.status === 'rejected' && !beingVerified && (
                <Text color={colors.error}>
                  To ogłoszenie zostało odrzucone. Po zapisaniu zmian zostanie zweryfikowane ponownie.
                </Text>
              )}

              {listing.images.length > 0 && (
                <Row horizontalArrangement={{ spacedBy: spacing.small }} modifiers={[fillMaxWidth(), horizontalScroll()]}>
                  {listing.images.map((image) => (
                    <Image
                      key={image.url}
                      source={{ uri: mediaUrl(image.url) }}
                      contentScale="crop"
                      contentDescription={`Zdjęcie ${image.position + 1}`}
                      modifiers={[size(96, 96), clip(Shapes.RoundedCorner(12))]}
                    />
                  ))}
                </Row>
              )}
              <Text color={colors.onSurfaceVariant}>
                {beingVerified
                  ? 'Ogłoszenie czeka na weryfikację. Edycja będzie możliwa po jej zakończeniu, a usunąć je możesz już teraz.'
                  : 'Zdjęć nie można na razie zmieniać. Zmiana treści wymaga ponownej weryfikacji ogłoszenia.'}
              </Text>

              <ListingFields
                form={form}
                enabled={canEdit}
                categoriesLoading={categories.loading}
                categoriesError={categories.error}
                onReloadCategories={() => void categories.reload()}
              />

              {form.generalError && <Text color={colors.error}>{form.generalError}</Text>}

              {busy && <LinearProgressIndicator modifiers={[fillMaxWidth()]} />}
              <Button enabled={canEdit} modifiers={[fillMaxWidth()]} onClick={() => void save()}>
                <Text>{busy === 'saving' ? 'Zapisywanie…' : 'Zapisz zmiany'}</Text>
              </Button>
              <OutlinedButton enabled={enabled} modifiers={[fillMaxWidth()]} onClick={confirmDelete}>
                <Text color={colors.error}>{busy === 'deleting' ? 'Usuwanie…' : 'Usuń ogłoszenie'}</Text>
              </OutlinedButton>
            </Column>
          </Host>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
