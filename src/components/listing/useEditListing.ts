import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert } from 'react-native';
import Toast from 'react-native-toast-message';

import { getErrorDetail, parseAccountBlock } from '@/api/accountBlock';
import { getErrorMessage } from '@/api/client';
import {
  deleteListing,
  isBeingVerified,
  parseListingError,
  updateListing,
  type FilterValue,
  type ListingDetails,
  type ListingPatch,
} from '@/api/listings';
import type { useListingCategories } from '@/hooks/useListingCategories';
import { useT, type Translate } from '@/i18n';
import type { FilterInput } from './FilterField';
import { formatNumberInput, useListingForm, type ListingFormInitial } from './useListingForm';

export type EditListingProps = {
  listing: ListingDetails;
  categories: ReturnType<typeof useListingCategories>;
};

function toInitial(listing: ListingDetails, t: Translate): ListingFormInitial {
  const filters: Record<number, FilterInput> = {};
  for (const { filter_id, value } of listing.filters) {
    // `range` jest w formularzu tekstem, jak w polu do wpisania.
    filters[filter_id] = typeof value === 'number' ? formatNumberInput(value, t) : value;
  }
  return {
    name: listing.name,
    price: formatNumberInput(listing.price, t),
    description: listing.description ?? '',
    categoryId: listing.category_id,
    filters,
  };
}

function sameFilters(a: Record<number, FilterValue>, b: Record<number, FilterValue>): boolean {
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => a[Number(key)] === b[Number(key)]);
}

/** Edycja i usuwanie własnego ogłoszenia, wspólne dla Androida i iOS. */
export function useEditListing(listing: ListingDetails, categories: EditListingProps['categories']) {
  const t = useT();
  const [initial] = useState(() => toInitial(listing, t));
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
    Toast.show({ type: 'error', text1: t('listing.missing'), text2: t('listing.maybeDeleted') });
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
      Toast.show({ type: 'info', text1: t('listing.nothingChanged') });
      leave();
      return;
    }

    lock.current = true;
    setBusy('saving');
    try {
      const updated = await updateListing(listing.id, patch);
      Toast.show({
        type: 'success',
        text1: t('listing.saved'),
        text2: updated.status === 'accepted' ? undefined : t('listing.reviewAgain'),
      });
      leave();
    } catch (error) {
      if (parseAccountBlock(error) || handleNotFound(error)) return;
      if (getErrorDetail(error)?.code === 'LISTING_BEING_VERIFIED') {
        // Weryfikacja zaczęła się po otwarciu ekranu (np. po edycji na innym urządzeniu).
        setBeingVerified(true);
        Toast.show({
          type: 'error',
          text1: t('listing.notSaved'),
          text2: getErrorMessage(error, t('listing.isPending')),
        });
        return;
      }
      const parsed = parseListingError(error, t('listing.saveFailed'));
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
      Toast.show({ type: 'success', text1: t('listing.deleted') });
      leave();
    } catch (error) {
      if (parseAccountBlock(error) || handleNotFound(error)) return;
      form.setGeneralError(getErrorMessage(error, t('listing.deleteFailed')));
    } finally {
      lock.current = false;
      setBusy(null);
    }
  };

  const confirmDelete = () => {
    Alert.alert(t('listing.deleteAsk'), t('listing.deleteInfo'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: () => void remove() },
    ]);
  };

  const enabled = busy === null;
  const canEdit = enabled && !beingVerified;

  return { form, busy, beingVerified, enabled, canEdit, save, confirmDelete };
}
