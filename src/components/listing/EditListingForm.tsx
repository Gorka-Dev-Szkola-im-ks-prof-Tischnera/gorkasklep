import { Button, Column, Image, LinearProgressIndicator, OutlinedButton, Row, Text } from '@expo/ui/jetpack-compose';
import { clip, fillMaxWidth, horizontalScroll, Shapes, size } from '@expo/ui/jetpack-compose/modifiers';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Host } from '@/components/ComposeHost';
import { mediaUrl } from '@/api/listings';
import { useT } from '@/i18n';
import { layout, spacing, useAppTheme } from '@/theme';
import { ListingFields } from './ListingFields';
import { useEditListing, type EditListingProps } from './useEditListing';

/** Formularz edycji własnego ogłoszenia (na iOS: EditListingForm.ios.tsx). */
export function EditListingForm({ listing, categories }: EditListingProps) {
  const t = useT();
  const { scheme, colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { form, busy, beingVerified, enabled, canEdit, save, confirmDelete } = useEditListing(listing, categories);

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
                  {t('listing.rejectedInfo')}
                </Text>
              )}

              {listing.images.length > 0 && (
                <Row horizontalArrangement={{ spacedBy: spacing.small }} modifiers={[fillMaxWidth(), horizontalScroll()]}>
                  {listing.images.map((image) => (
                    <Image
                      key={image.url}
                      source={{ uri: mediaUrl(image.url) }}
                      contentScale="crop"
                      contentDescription={t('photo.number', { number: image.position + 1 })}
                      modifiers={[size(96, 96), clip(Shapes.RoundedCorner(12))]}
                    />
                  ))}
                </Row>
              )}
              <Text color={colors.onSurfaceVariant}>
                {beingVerified
                  ? t('listing.pendingInfo')
                  : t('listing.photosLocked')}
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
                <Text>{busy === 'saving' ? t('common.saving') : t('listing.saveChanges')}</Text>
              </Button>
              <OutlinedButton enabled={enabled} modifiers={[fillMaxWidth()]} onClick={confirmDelete}>
                <Text color={colors.error}>{busy === 'deleting' ? t('common.deleting') : t('listing.delete')}</Text>
              </OutlinedButton>
            </Column>
          </Host>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
