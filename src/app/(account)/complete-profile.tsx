import ArrowDropDown from '@expo/material-symbols/arrow_drop_down.xml';
import {
  Button,
  Column,
  DropdownMenuItem,
  ExposedDropdownMenu,
  ExposedDropdownMenuBox,
  Host,
  Icon,
  OutlinedButton,
  OutlinedTextField,
  Row,
  Text,
  TextButton,
  useNativeState,
} from '@expo/ui/jetpack-compose';
import { fillMaxWidth, menuAnchor } from '@expo/ui/jetpack-compose/modifiers';
import { useRef, useState } from 'react';
import { Controller } from 'react-hook-form';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { signOut } from '@/api/session';
import { Avatar } from '@/components/Avatar';
import {
  PROFILE_RULES,
  useCompleteProfile,
  validateClass,
  type ProfileValues,
  type TextFieldName,
} from '@/hooks/useCompleteProfile';
import { layout, spacing, typography, useAppTheme } from '@/theme';

// Pokazywany przez guard w src/app/_layout.tsx, gdy backend zwróci 403 ACCOUNT_NOT_CREATED.
// Po zapisaniu profilu /api/user/me odpowiada 200, więc guard sam wraca do zakładek.
export default function CompleteProfile() {
  const { scheme, colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [classMenuOpen, setClassMenuOpen] = useState(false);
  // Pole klasy jest tylko do odczytu; jego tekst ustawiamy po wybraniu pozycji z menu.
  const classLabel = useNativeState('');
  const {
    message, control, errors, isSubmitting, submit, serverError,
    classes, classesLoading, classesError, reloadClasses,
    photoUri, photoError, pickingPhoto, choosePhoto, removePhoto,
  } = useCompleteProfile(() => classLabel.set(''));

  const hadFocus = useRef<Record<TextFieldName, boolean>>({
    username: false,
    first_name: false,
    last_name: false,
  });
  const handleFocus = (name: TextFieldName, onBlur: () => void) => (focused: boolean) => {
    if (focused) hadFocus.current[name] = true;
    else if (hadFocus.current[name]) onBlur();
  };

  const textField = (
    name: TextFieldName,
    label: string,
    capitalization: 'none' | 'words',
  ) => (
    <Controller<ProfileValues, TextFieldName>
      control={control}
      name={name}
      rules={PROFILE_RULES[name]}
      render={({ field }) => (
        <OutlinedTextField
          singleLine
          isError={!!errors[name]}
          modifiers={[fillMaxWidth()]}
          keyboardOptions={{ capitalization, autoCorrectEnabled: false, imeAction: 'next' }}
          onValueChange={field.onChange}
          onFocusChanged={handleFocus(name, field.onBlur)}
        >
          <OutlinedTextField.Label><Text>{label}</Text></OutlinedTextField.Label>
          {errors[name] && (
            <OutlinedTextField.SupportingText>
              <Text color={colors.error}>{errors[name]?.message}</Text>
            </OutlinedTextField.SupportingText>
          )}
        </OutlinedTextField>
      )}
    />
  );

  return (
    <View style={[layout.screen, { backgroundColor: colors.background, paddingBottom: insets.bottom }]}>
      <KeyboardAvoidingView style={layout.screen} behavior="height">
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[layout.screenContent, { paddingTop: spacing.large }]}
        >
          <Host colorScheme={scheme} matchContents={{ vertical: true }} style={layout.fullWidth}>
            <Column verticalArrangement={{ spacedBy: spacing.medium }} modifiers={[fillMaxWidth()]}>
              <Text color={colors.onSurfaceVariant} style={typography.body}>
                {message}
              </Text>

              {textField('username', 'Nazwa użytkownika', 'none')}
              {textField('first_name', 'Imię', 'words')}
              {textField('last_name', 'Nazwisko', 'words')}

              <Controller
                control={control}
                name="class_id"
                rules={{ validate: validateClass }}
                render={({ field }) => (
                  <ExposedDropdownMenuBox
                    expanded={classMenuOpen}
                    onExpandedChange={(open) => {
                      if (classesLoading || classes.length === 0) return;
                      setClassMenuOpen(open);
                      if (!open) field.onBlur();
                    }}
                    modifiers={[fillMaxWidth()]}
                  >
                    <OutlinedTextField
                      readOnly
                      singleLine
                      value={classLabel}
                      enabled={!classesLoading && classes.length > 0}
                      isError={!!errors.class_id || !!classesError}
                      modifiers={[menuAnchor('primaryNotEditable'), fillMaxWidth()]}
                    >
                      <OutlinedTextField.Label><Text>Klasa</Text></OutlinedTextField.Label>
                      <OutlinedTextField.TrailingIcon>
                        <Icon source={ArrowDropDown} size={24} tint={colors.onSurfaceVariant} />
                      </OutlinedTextField.TrailingIcon>
                      {(classesLoading || classesError || errors.class_id) && (
                        <OutlinedTextField.SupportingText>
                          <Text color={classesLoading ? colors.onSurfaceVariant : colors.error}>
                            {classesLoading ? 'Ładowanie klas…' : (classesError ?? errors.class_id?.message)}
                          </Text>
                        </OutlinedTextField.SupportingText>
                      )}
                    </OutlinedTextField>

                    <ExposedDropdownMenu expanded={classMenuOpen} onDismissRequest={() => setClassMenuOpen(false)}>
                      {classes.map((schoolClass) => (
                        <DropdownMenuItem
                          key={schoolClass.id}
                          onClick={() => {
                            field.onChange(schoolClass.id);
                            classLabel.set(schoolClass.name);
                            setClassMenuOpen(false);
                          }}
                        >
                          <DropdownMenuItem.Text><Text>{schoolClass.name}</Text></DropdownMenuItem.Text>
                        </DropdownMenuItem>
                      ))}
                    </ExposedDropdownMenu>
                  </ExposedDropdownMenuBox>
                )}
              />
              {classesError && (
                <TextButton onClick={reloadClasses}>
                  <Text>Pobierz klasy ponownie</Text>
                </TextButton>
              )}

              <Text color={colors.onSurface} style={typography.body}>Zdjęcie profilowe (opcjonalne)</Text>
              <Row
                verticalAlignment="center"
                horizontalArrangement={{ spacedBy: spacing.small }}
                modifiers={[fillMaxWidth()]}
              >
                <Avatar uri={photoUri} size={64} />
                <TextButton enabled={!isSubmitting && !pickingPhoto} onClick={() => void choosePhoto()}>
                  <Text>{photoUri ? 'Zmień zdjęcie' : 'Dodaj zdjęcie'}</Text>
                </TextButton>
                {photoUri && (
                  <TextButton enabled={!isSubmitting && !pickingPhoto} onClick={removePhoto}>
                    <Text>Usuń zdjęcie</Text>
                  </TextButton>
                )}
              </Row>
              {photoError && <Text color={colors.error}>{photoError}</Text>}

              {serverError && <Text color={colors.error}>{serverError}</Text>}

              <Button enabled={!isSubmitting && !pickingPhoto} modifiers={[fillMaxWidth()]} onClick={submit}>
                <Text>{isSubmitting ? 'Zapisywanie…' : 'Zapisz profil'}</Text>
              </Button>
              <OutlinedButton enabled={!isSubmitting} modifiers={[fillMaxWidth()]} onClick={() => void signOut()}>
                <Text>Wyloguj się</Text>
              </OutlinedButton>
            </Column>
          </Host>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
