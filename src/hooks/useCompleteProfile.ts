import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { useForm, type RegisterOptions, type SubmitHandler } from 'react-hook-form';
import Toast from 'react-native-toast-message';

import { getAccountBlock, getErrorDetail, subscribeAccountBlock } from '@/api/accountBlock';
import { api, getErrorMessage } from '@/api/client';
import { getAvatarErrorMessage, uploadAvatar } from '@/api/user';
import { checkAccount } from '@/hooks/useAccountCheck';
import { translate, useT, type Translate } from '@/i18n';
import { serverMessage } from '@/i18n/serverMessage';
import { pickAvatar } from '@/utils/pickAvatar';

type SchoolClass = { id: number; name: string };

export type ProfileValues = {
  username: string;
  first_name: string;
  last_name: string;
  class_id: number | null;
};

export type TextFieldName = 'username' | 'first_name' | 'last_name';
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
        .catch((err: unknown) => setError(getErrorMessage(err, translate('profile.classesFailed'))))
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

export const profileRules = (t: Translate): Record<TextFieldName, TextRules> => ({
  username: {
    required: t('profile.usernameRequired'),
    minLength: { value: 3, message: t('profile.usernameMin') },
    maxLength: { value: 30, message: t('profile.maxLength', { max: 30 }) },
    pattern: { value: USERNAME_PATTERN, message: t('profile.usernameSpaces') },
  },
  first_name: {
    validate: (value) => String(value).trim().length > 0 || t('profile.firstNameRequired'),
    maxLength: { value: 50, message: t('profile.maxLength', { max: 50 }) },
  },
  last_name: {
    validate: (value) => String(value).trim().length > 0 || t('profile.lastNameRequired'),
    maxLength: { value: 50, message: t('profile.maxLength', { max: 50 }) },
  },
});

export const validateClass = (value: number | null) => value !== null || translate('profile.classRequired');

/** Formularz profilu, wspólny dla Androida i iOS. `onClassReset`: wybrana klasa przestała istnieć. */
export function useCompleteProfile(onClassReset: () => void = () => undefined) {
  const t = useT();
  const block = useSyncExternalStore(subscribeAccountBlock, getAccountBlock);
  const { classes, loading: classesLoading, error: classesError, reload: reloadClasses } = useSchoolClasses();
  const [serverError, setServerError] = useState<string | null>(null);
  // Opcjonalne zdjęcie: wysyłane dopiero po założeniu profilu.
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [pickingPhoto, setPickingPhoto] = useState(false);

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
    } catch {
      setPhotoError(t('photo.prepareFailedOther'));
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
        text1: t('profile.savedWithoutPhoto'),
        text2: getAvatarErrorMessage(error, t('profile.addPhotoLater')),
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
      const message = getErrorMessage(error, t('profile.saveFailed'));
      switch (getErrorDetail(error)?.code) {
        case 'USERNAME_TAKEN': // 409
          setError('username', { message: t('profile.usernameTaken') }, { shouldFocus: false });
          return;
        case 'CLASS_NOT_FOUND': // 422: lista klas mogła się zmienić
          setValue('class_id', null);
          onClassReset();
          setError('class_id', { message: t('profile.classMissing') });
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

  return {
    message: block?.message ? serverMessage(block.message, t) : t('profile.notCreated'),
    control,
    errors,
    isSubmitting,
    submit: () => void handleSubmit(onSubmit)(),
    serverError,
    classes,
    classesLoading,
    classesError,
    reloadClasses,
    photoUri,
    photoError,
    pickingPhoto,
    choosePhoto,
    removePhoto: () => setPhotoUri(null),
  };
}
