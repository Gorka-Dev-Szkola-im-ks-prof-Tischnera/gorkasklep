import { HStack, Section } from '@expo/ui/swift-ui';
import { Controller } from 'react-hook-form';

import { signOut } from '@/api/session';
import { Avatar } from '@/components/Avatar';
import { DropdownField } from '@/components/listing/DropdownField';
import { FormActions, FormButton, FormScreen, FormTextField, Note, Supporting } from '@/components/swiftui';
import {
  PROFILE_RULES,
  useCompleteProfile,
  validateClass,
  type ProfileValues,
  type TextFieldName,
} from '@/hooks/useCompleteProfile';

const FIELDS = [
  { name: 'username', label: 'Nazwa użytkownika', contentType: 'nickname', capitalization: 'never' },
  { name: 'first_name', label: 'Imię', contentType: 'givenName', capitalization: 'words' },
  { name: 'last_name', label: 'Nazwisko', contentType: 'familyName', capitalization: 'words' },
] as const;

// Pokazywany przez guard w src/app/_layout.tsx, gdy backend zwróci 403 ACCOUNT_NOT_CREATED.
export default function CompleteProfile() {
  const {
    message, control, errors, isSubmitting, submit, serverError,
    classes, classesLoading, classesError, reloadClasses,
    photoUri, photoError, pickingPhoto, choosePhoto, removePhoto,
  } = useCompleteProfile();
  const canChangePhoto = !isSubmitting && !pickingPhoto;

  return (
    <FormScreen>
      <Section header={<Note>{message}</Note>}>
        {FIELDS.map(({ name, label, contentType, capitalization }) => (
          <Controller<ProfileValues, TextFieldName>
            key={name}
            control={control}
            name={name}
            rules={PROFILE_RULES[name]}
            render={({ field }) => (
              <FormTextField
                label={label}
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
              label="Klasa"
              options={classes.map((item) => ({ value: item.id, label: item.name }))}
              selectedLabel={classes.find((item) => item.id === field.value)?.name ?? ''}
              onSelect={field.onChange}
              enabled={!classesLoading}
              error={classesError ?? errors.class_id?.message}
              hint={classesLoading ? 'Ładowanie klas…' : undefined}
            />
          )}
        />
        {classesError && <FormButton kind="plain" label="Pobierz klasy ponownie" onPress={reloadClasses} />}
      </Section>

      <Section title="Zdjęcie profilowe (opcjonalne)" footer={<Supporting error={photoError ?? undefined} />}>
        <HStack spacing={12}>
          <Avatar uri={photoUri} size={64} />
          <FormButton
            kind="plain"
            label={photoUri ? 'Zmień' : 'Dodaj zdjęcie'}
            enabled={canChangePhoto}
            onPress={() => void choosePhoto()}
          />
          {photoUri && <FormButton kind="plain" destructive label="Usuń" enabled={canChangePhoto} onPress={removePhoto} />}
        </HStack>
      </Section>

      <FormActions error={serverError}>
        <FormButton
          label={isSubmitting ? 'Zapisywanie…' : 'Zapisz profil'}
          busy={isSubmitting}
          enabled={canChangePhoto}
          onPress={submit}
        />
        <FormButton kind="glass" label="Wyloguj się" enabled={!isSubmitting} onPress={() => void signOut()} />
      </FormActions>
    </FormScreen>
  );
}
