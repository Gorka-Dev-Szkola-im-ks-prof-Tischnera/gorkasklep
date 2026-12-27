import { RNHostView, Section } from '@expo/ui/swift-ui';
import { Image } from 'expo-image';
import { ScrollView } from 'react-native';

import { mediaUrl } from '@/api/listings';
import { FormActions, FormButton, FormScreen, Note } from '@/components/swiftui';
import { spacing } from '@/theme';
import { ListingFields } from './ListingFields';
import { useEditListing, type EditListingProps } from './useEditListing';

/** Formularz edycji własnego ogłoszenia. */
export function EditListingForm({ listing, categories }: EditListingProps) {
  const { form, busy, beingVerified, enabled, canEdit, save, confirmDelete } = useEditListing(listing, categories);

  return (
    <FormScreen>
      <Section>
        {listing.status === 'rejected' && !beingVerified && (
          <Note tone="error">
            To ogłoszenie zostało odrzucone. Po zapisaniu zmian zostanie zweryfikowane ponownie.
          </Note>
        )}
        {listing.images.length > 0 && (
          <RNHostView matchContents={{ vertical: true }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.small }}>
              {listing.images.map((image) => (
                <Image
                  key={image.url}
                  source={{ uri: mediaUrl(image.url) }}
                  contentFit="cover"
                  accessibilityLabel={`Zdjęcie ${image.position + 1}`}
                  style={{ width: 96, height: 96, borderRadius: 16 }}
                />
              ))}
            </ScrollView>
          </RNHostView>
        )}
        <Note>
          {beingVerified
            ? 'Ogłoszenie czeka na weryfikację. Edycja będzie możliwa po jej zakończeniu, a usunąć je możesz już teraz.'
            : 'Zdjęć nie można na razie zmieniać. Zmiana treści wymaga ponownej weryfikacji ogłoszenia.'}
        </Note>
      </Section>

      <ListingFields
        form={form}
        enabled={canEdit}
        categoriesLoading={categories.loading}
        categoriesError={categories.error}
        onReloadCategories={() => void categories.reload()}
      />

      <FormActions error={form.generalError}>
        <FormButton
          label={busy === 'saving' ? 'Zapisywanie…' : 'Zapisz zmiany'}
          busy={busy === 'saving'}
          enabled={canEdit}
          onPress={() => void save()}
        />
        <FormButton
          kind="glass"
          destructive
          label={busy === 'deleting' ? 'Usuwanie…' : 'Usuń ogłoszenie'}
          busy={busy === 'deleting'}
          enabled={enabled}
          onPress={confirmDelete}
        />
      </FormActions>
    </FormScreen>
  );
}
