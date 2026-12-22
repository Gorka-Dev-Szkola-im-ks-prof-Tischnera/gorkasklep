import { Button, Column, Host, LinearProgressIndicator, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { parseAccountBlock } from '@/api/accountBlock';
import { createListing, parseListingError } from '@/api/listings';
import { ListingFields } from '@/components/listing/ListingFields';
import { PhotoPicker, type Photo } from '@/components/listing/PhotoPicker';
import { useListingForm } from '@/components/listing/useListingForm';
import { useListingCategories } from '@/hooks/useListingCategories';
import { layout, spacing, useAppTheme } from '@/theme';

export default function AddListing() {
  const { scheme, colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const categories = useListingCategories();
  const form = useListingForm(categories.categories);

  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photoErrors, setPhotoErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  // Blokada przed podwójnym wysłaniem (dwa szybkie tapnięcia przed przerysowaniem przycisku).
  const submitLock = useRef(false);

  const changePhotos = (next: Photo[]) => {
    setPhotos(next);
    form.clearError('images');
    // Błąd przypięty do usuniętego zdjęcia znika razem z nim.
    setPhotoErrors((current) =>
      Object.fromEntries(Object.entries(current).filter(([key]) => next.some((photo) => photo.key === key))),
    );
  };

  const onSubmit = async () => {
    if (submitLock.current) return;
    setPhotoErrors({});
    const values = form.validate(photos.length === 0 ? { images: 'Dodaj co najmniej jedno zdjęcie' } : {});
    if (!values) return;

    submitLock.current = true;
    setSubmitting(true);
    try {
      await createListing({ ...values, imageUris: photos.map((photo) => photo.uri) });
      Toast.show({ type: 'success', text1: 'Ogłoszenie dodane', text2: 'Znajdziesz je w zakładce Konto → Moje ogłoszenia.' });
      if (router.canGoBack()) router.back();
      else router.replace('/');
    } catch (error) {
      // 403 z blokadą konta: interceptor w client.ts zapisał blokadę, a guard w _layout.tsx
      // zamienia ten ekran na uzupełnienie profilu / weryfikację.
      if (parseAccountBlock(error)) return;

      const parsed = parseListingError(error, 'Nie udało się dodać ogłoszenia');
      const nextPhotoErrors: Record<string, string> = {};
      form.showServerError(parsed, (target, message) => {
        if (!target.startsWith('image:')) return false;
        // Indeks z serwera to pozycja w wysłanej kolejności, czyli w `photos`.
        const photo = photos[Number(target.slice('image:'.length))];
        if (!photo) return false;
        nextPhotoErrors[photo.key] = message;
        return true;
      });
      setPhotoErrors(nextPhotoErrors);
      if (parsed.reloadCategories) {
        const fresh = await categories.reload();
        if (fresh) form.syncCategories(fresh);
      }
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  };

  return (
    <View style={[layout.screen, { backgroundColor: colors.background, paddingBottom: insets.bottom }]}>
      <KeyboardAvoidingView style={layout.screen} behavior="height">
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[layout.screenContent, { paddingTop: spacing.large }]}
        >
          <Host colorScheme={scheme} matchContents={{ vertical: true }} style={layout.fullWidth}>
            <Column verticalArrangement={{ spacedBy: spacing.medium }} modifiers={[fillMaxWidth()]}>
              <PhotoPicker
                photos={photos}
                onChange={changePhotos}
                error={form.errors.images}
                photoErrors={photoErrors}
                enabled={!submitting}
              />

              <ListingFields
                form={form}
                enabled={!submitting}
                categoriesLoading={categories.loading}
                categoriesError={categories.error}
                onReloadCategories={() => void categories.reload()}
              />

              {form.generalError && <Text color={colors.error}>{form.generalError}</Text>}

              {submitting && <LinearProgressIndicator modifiers={[fillMaxWidth()]} />}
              <Button enabled={!submitting} modifiers={[fillMaxWidth()]} onClick={() => void onSubmit()}>
                <Text>{submitting ? 'Wysyłanie…' : 'Dodaj ogłoszenie'}</Text>
              </Button>
            </Column>
          </Host>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
