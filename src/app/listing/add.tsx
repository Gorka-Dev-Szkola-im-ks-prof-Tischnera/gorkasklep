import { Button, Column, LinearProgressIndicator, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Host } from '@/components/ComposeHost';
import { ListingFields } from '@/components/listing/ListingFields';
import { PhotoPicker } from '@/components/listing/PhotoPicker';
import { useAddListing } from '@/components/listing/useAddListing';
import { useT } from '@/i18n';
import { layout, spacing, useAppTheme } from '@/theme';

export default function AddListing() {
  const t = useT();
  const { scheme, colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { categories, form, photos, changePhotos, photoErrors, submitting, submit } = useAddListing();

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
              <Button enabled={!submitting} modifiers={[fillMaxWidth()]} onClick={() => void submit()}>
                <Text>{submitting ? t('common.sending') : t('listing.add')}</Text>
              </Button>
            </Column>
          </Host>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
