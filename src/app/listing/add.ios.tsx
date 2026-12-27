import { ListingFields } from '@/components/listing/ListingFields';
import { PhotoPicker } from '@/components/listing/PhotoPicker';
import { useAddListing } from '@/components/listing/useAddListing';
import { FormActions, FormButton, FormScreen } from '@/components/swiftui';

export default function AddListing() {
  const { categories, form, photos, changePhotos, photoErrors, submitting, submit } = useAddListing();

  return (
    <FormScreen>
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
      <FormActions error={form.generalError}>
        <FormButton
          label={submitting ? 'Wysyłanie…' : 'Dodaj ogłoszenie'}
          busy={submitting}
          enabled={!submitting}
          onPress={() => void submit()}
        />
      </FormActions>
    </FormScreen>
  );
}
