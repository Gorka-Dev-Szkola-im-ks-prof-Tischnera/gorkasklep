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
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Controller, useForm, type RegisterOptions, type SubmitHandler } from 'react-hook-form';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { getAccountBlock, getErrorDetail, subscribeAccountBlock } from '@/api/accountBlock';
import { api, getErrorMessage } from '@/api/client';
import { signOut } from '@/api/session';
import { getAvatarErrorMessage, uploadAvatar } from '@/api/user';
import { Avatar } from '@/components/Avatar';
import { useGorkaVerify } from '@/hooks/GorkaVerify';
import { checkAccount } from '@/hooks/useAccountCheck';
import { layout, spacing, typography, useAppTheme } from '@/theme';
import { pickAvatar } from '@/utils/pickAvatar';

const DEFAULT_MESSAGE = 'Konto nie zostało jeszcze założone. Uzupełnij profil.';

type SchoolClass = { id: number; name: string };

type ProfileValues = {
  username: string;
  first_name: string;
  last_name: string;
  class_id: number | null;
};

type TextFieldName = 'username' | 'first_name' | 'last_name';
type TextRules = Omit<
  RegisterOptions<ProfileValues, TextFieldName>,
  'disabled' | 'valueAsNumber' | 'valueAsDate' | 'setValueAs'
>;

const USERNAME_PATTERN = /^\S+$/;

/** Lista klas z GET /api/user/class. */
function useSchoolClasses() {
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Stan zmieniamy dopiero w callbackach odpowiedzi; `loading` startuje jako true.
  const fetchClasses = useCallback(
    () =>
      api
        .get<SchoolClass[]>('/api/user/class')
        .then((response) => setClasses(response.data))
        .catch((err: unknown) => setError(getErrorMessage(err, 'Nie udało się pobrać listy klas')))
        .finally(() => setLoading(false)),
    [],
  );

  useEffect(() => {
    void fetchClasses();
  }, [fetchClasses]);

  const reload = useCallback(() => {
    setLoading(true);
    setError(null);
    void fetchClasses();
  }, [fetchClasses]);

  return { classes, loading, error, reload };
}

// Pokazywany przez guard w src/app/_layout.tsx, gdy backend zwróci 403 ACCOUNT_NOT_CREATED.
// Po zapisaniu profilu /api/user/me odpowiada 200, więc guard sam wraca do zakładek.
export default function CompleteProfile() {
  const { scheme, colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const block = useSyncExternalStore(subscribeAccountBlock, getAccountBlock);
  const { classes, loading: classesLoading, error: classesError, reload: reloadClasses } = useSchoolClasses();

  const [classMenuOpen, setClassMenuOpen] = useState(false);
  // Pole klasy jest tylko do odczytu; jego tekst ustawiamy po wybraniu pozycji z menu.
  const classLabel = useNativeState('');
  const [serverError, setServerError] = useState<string | null>(null);
  // Opcjonalne zdjęcie: wysyłane dopiero po założeniu profilu.
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [pickingPhoto, setPickingPhoto] = useState(false);
  // Skrót: po weryfikacji przez GorkaAPI profil zatwierdzi się od razu po zapisaniu.
  const gorka = useGorkaVerify();

  const hadFocus = useRef<Record<TextFieldName, boolean>>({
    username: false,
    first_name: false,
    last_name: false,
  });
  const handleFocus = (name: TextFieldName, onBlur: () => void) => (focused: boolean) => {
    if (focused) hadFocus.current[name] = true;
    else if (hadFocus.current[name]) onBlur();
  };

  const { control, handleSubmit, setError, setValue, formState: { errors, isSubmitting } } = useForm<ProfileValues>({
    defaultValues: { username: '', first_name: '', last_name: '', class_id: null },
    mode: 'onTouched',
  });

  const choosePhoto = async () => {
    setPickingPhoto(true);
    setPhotoError(null);
    try {
      const uri = await pickAvatar();
      if (uri) setPhotoUri(uri);
    } catch (error) {
      console.error('Nie udało się przygotować zdjęcia:', error);
      setPhotoError('Nie udało się przygotować zdjęcia. Wybierz inne.');
    } finally {
      setPickingPhoto(false);
    }
  };

  // Profil już istnieje, więc błąd zdjęcia tylko zgłaszamy i idziemy dalej.
  const sendPhoto = async (uri: string) => {
    try {
      await uploadAvatar(uri);
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Profil zapisany, ale bez zdjęcia',
        text2: getAvatarErrorMessage(error, 'Dodaj je później w zakładce Konto'),
      });
    }
  };

  const onSubmit: SubmitHandler<ProfileValues> = async ({ username, first_name, last_name, class_id }) => {
    setServerError(null);
    try {
      await api.post('/api/user/profile', {
        username: username.trim(),
        first_name: first_name.trim(),
        last_name: last_name.trim(),
        class_id,
      });
      if (photoUri) await sendPhoto(photoUri);
      // Zdejmuje blokadę, jeśli /me już odpowiada 200; wtedy guard przełącza na zakładki.
      await checkAccount({ force: true });
    } catch (error) {
      const message = getErrorMessage(error, 'Nie udało się zapisać profilu');
      switch (getErrorDetail(error)?.code) {
        case 'USERNAME_TAKEN': // 409
          setError('username', { message: 'Ta nazwa użytkownika jest już zajęta' }, { shouldFocus: false });
          return;
        case 'CLASS_NOT_FOUND': // 422: lista klas mogła się zmienić
          setValue('class_id', null);
          classLabel.set('');
          setError('class_id', { message: 'Wybrana klasa nie istnieje. Wybierz ją ponownie.' });
          reloadClasses();
          return;
        case 'PROFILE_EXISTS': // 409: profil już jest (np. zapisany z innego urządzenia)
          await checkAccount({ force: true });
          return;
        default:
          setServerError(message);
      }
    }
  };

  const textField = (
    name: TextFieldName,
    label: string,
    rules: TextRules,
    capitalization: 'none' | 'words',
  ) => (
    <Controller<ProfileValues, TextFieldName>
      control={control}
      name={name}
      rules={rules}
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
                {block?.message || DEFAULT_MESSAGE}
              </Text>

              {textField('username', 'Nazwa użytkownika', {
                required: 'Podaj nazwę użytkownika',
                minLength: { value: 3, message: 'Minimum 3 znaki' },
                maxLength: { value: 30, message: 'Maksymalnie 30 znaków' },
                pattern: { value: USERNAME_PATTERN, message: 'Nazwa nie może zawierać spacji' },
              }, 'none')}
              {textField('first_name', 'Imię', {
                validate: (value) => String(value).trim().length > 0 || 'Podaj imię',
                maxLength: { value: 50, message: 'Maksymalnie 50 znaków' },
              }, 'words')}
              {textField('last_name', 'Nazwisko', {
                validate: (value) => String(value).trim().length > 0 || 'Podaj nazwisko',
                maxLength: { value: 50, message: 'Maksymalnie 50 znaków' },
              }, 'words')}

              <Controller
                control={control}
                name="class_id"
                rules={{ validate: (value) => value !== null || 'Wybierz klasę' }}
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
                  <TextButton enabled={!isSubmitting && !pickingPhoto} onClick={() => setPhotoUri(null)}>
                    <Text>Usuń zdjęcie</Text>
                  </TextButton>
                )}
              </Row>
              {photoError && <Text color={colors.error}>{photoError}</Text>}

              {serverError && <Text color={colors.error}>{serverError}</Text>}

              <Button enabled={!isSubmitting && !pickingPhoto && !gorka.isLoading} modifiers={[fillMaxWidth()]} onClick={handleSubmit(onSubmit)}>
                <Text>{isSubmitting ? 'Zapisywanie…' : 'Zapisz profil'}</Text>
              </Button>
              <OutlinedButton enabled={!isSubmitting && !gorka.isLoading} modifiers={[fillMaxWidth()]} onClick={() => void signOut()}>
                <Text>Wyloguj się</Text>
              </OutlinedButton>
            </Column>
          </Host>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
