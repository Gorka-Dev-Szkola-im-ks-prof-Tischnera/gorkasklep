import { RNHostView, Section } from '@expo/ui/swift-ui';
import { Image } from 'expo-image';
import { ScrollView } from 'react-native';

import { mediaUrl } from '@/api/listings';
import { FormActions, FormButton, FormScreen, Note } from '@/components/swiftui';
import { useT } from '@/i18n';
import { spacing } from '@/theme';
import { ListingFields } from './ListingFields';
import { useEditListing, type EditListingProps } from './useEditListing';

/** Formularz edycji własnego ogłoszenia. */
export function EditListingForm({ listing, categories }: EditListingProps) {
  const t = useT();
  const { form, busy, beingVerified, enabled, canEdit, save, confirmDelete } = useEditListing(listing, categories);

  return (
    <FormScreen>
      <Section>
        {listing.status === 'rejected' && !beingVerified && (
          <Note tone="error">
            {t('listing.rejectedInfo')}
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
                  accessibilityLabel={t('photo.number', { number: image.position + 1 })}
                  style={{ width: 96, height: 96, borderRadius: 16 }}
                />
              ))}
            </ScrollView>
          </RNHostView>
        )}
        <Note>
          {beingVerified
            ? t('listing.pendingInfo')
            : t('listing.photosLocked')}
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
          label={busy === 'saving' ? t('common.saving') : t('listing.saveChanges')}
          busy={busy === 'saving'}
          enabled={canEdit}
          onPress={() => void save()}
        />
        <FormButton
          kind="glass"
          destructive
          label={busy === 'deleting' ? t('common.deleting') : t('listing.delete')}
          busy={busy === 'deleting'}
          enabled={enabled}
          onPress={confirmDelete}
        />
      </FormActions>
    </FormScreen>
  );
}
