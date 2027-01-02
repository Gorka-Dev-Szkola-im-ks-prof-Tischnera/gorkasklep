import { HStack, Section } from '@expo/ui/swift-ui';
import { Controller } from 'react-hook-form';

import { signOut } from '@/api/session';
import { Avatar } from '@/components/Avatar';
import { LegalConsentField } from '@/components/LegalConsentField';
import { DropdownField } from '@/components/listing/DropdownField';
import { FormActions, FormButton, FormScreen, FormTextField, Note, Supporting } from '@/components/swiftui';
import {
  profileRules,
  useCompleteProfile,
  validateClass,
  type ProfileValues,
  type TextFieldName,
} from '@/hooks/useCompleteProfile';
import { useLegalConsent } from '@/hooks/useLegalConsent';
import { useT } from '@/i18n';

const FIELDS = [
  { name: 'username', labelKey: 'profile.username', contentType: 'nickname', capitalization: 'never' },
  { name: 'first_name', labelKey: 'profile.firstName', contentType: 'givenName', capitalization: 'words' },
  { name: 'last_name', labelKey: 'profile.lastName', contentType: 'familyName', capitalization: 'words' },
] as const;

// Pokazywany przez guard w src/app/_layout.tsx, gdy backend zwróci 403 ACCOUNT_NOT_CREATED.
export default function CompleteProfile() {
  const t = useT();
  const consent = useLegalConsent();
  const {
    message, control, errors, isSubmitting, submit, serverError,
    classes, classesLoading, classesError, reloadClasses,
    photoUri, photoError, pickingPhoto, choosePhoto, removePhoto,
  } = useCompleteProfile();
  const canChangePhoto = !isSubmitting && !pickingPhoto;

  return (
    <FormScreen>
      <Section header={<Note>{message}</Note>}>
        {FIELDS.map(({ name, labelKey, contentType, capitalization }) => (
          <Controller<ProfileValues, TextFieldName>
            key={name}
            control={control}
            name={name}
            rules={profileRules(t)[name]}
            render={({ field }) => (
              <FormTextField
                label={t(labelKey)}
                contentType={contentType}
                capitalization={capitalization}
                error={errors[name]?.message}
                onChange={field.onChange}
                onBlur={field.onBlur}
              />
            )}
          />
        ))}
        <Controller
          control={control}
          name="class_id"
          rules={{ validate: validateClass }}
          render={({ field }) => (
            <DropdownField
              label={t('profile.class')}
              options={classes.map((item) => ({ value: item.id, label: item.name }))}
              selectedLabel={classes.find((item) => item.id === field.value)?.name ?? ''}
              onSelect={field.onChange}
              enabled={!classesLoading}
              error={classesError ?? errors.class_id?.message}
              hint={classesLoading ? t('profile.classesLoading') : undefined}
            />
          )}
        />
        {classesError && <FormButton kind="plain" label={t('profile.classesReload')} onPress={reloadClasses} />}
      </Section>

      <Section title={t('profile.photoOptional')} footer={<Supporting error={photoError ?? undefined} />}>
        <HStack spacing={12}>
          <Avatar uri={photoUri} size={64} />
          <FormButton
            kind="plain"
            label={photoUri ? t('common.change') : t('photo.add')}
            enabled={canChangePhoto}
            onPress={() => void choosePhoto()}
          />
          {photoUri && <FormButton kind="plain" destructive label={t('common.delete')} enabled={canChangePhoto} onPress={removePhoto} />}
        </HStack>
      </Section>

      <LegalConsentField consent={consent} />

      <FormActions error={serverError}>
        <FormButton
          label={isSubmitting ? t('common.saving') : t('profile.save')}
          busy={isSubmitting}
          enabled={canChangePhoto}
          onPress={() => { if (consent.check()) submit(); }}
        />
        <FormButton kind="glass" label={t('auth.signOut')} enabled={!isSubmitting} onPress={() => void signOut()} />
      </FormActions>
    </FormScreen>
  );
}
