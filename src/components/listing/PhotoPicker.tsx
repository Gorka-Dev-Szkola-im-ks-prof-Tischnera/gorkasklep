import AddPhoto from '@expo/material-symbols/add_photo_alternate.xml';
import ChevronLeft from '@expo/material-symbols/chevron_left.xml';
import ChevronRight from '@expo/material-symbols/chevron_right.xml';
import Close from '@expo/material-symbols/close.xml';
import PhotoCamera from '@expo/material-symbols/photo_camera.xml';
import {
  Column,
  Icon,
  IconButton,
  Image,
  LinearProgressIndicator,
  OutlinedButton,
  Row,
  Text,
} from '@expo/ui/jetpack-compose';
import {
  border,
  clip,
  fillMaxWidth,
  horizontalScroll,
  Shapes,
  size,
  weight,
  width,
} from '@expo/ui/jetpack-compose/modifiers';
import { useT } from '@/i18n';
import { spacing, typography, useAppTheme } from '@/theme';
import { MAX_PHOTOS, usePhotoPicker, type PhotoPickerProps } from './usePhotoPicker';

const THUMB = 120;

/** Wybór zdjęć z galerii lub aparatu, miniatury z usuwaniem i zmianą kolejności. Renderuj w `Host`. */
export function PhotoPicker({ photos, onChange, error, photoErrors, enabled }: PhotoPickerProps) {
  const t = useT();
  const { colors } = useAppTheme();
  const { processing, pickError, editable, canAdd, pickFromGallery, takePhoto, move, remove } =
    usePhotoPicker(photos, onChange, enabled);
  const message = pickError ?? error;

  return (
    <Column verticalArrangement={{ spacedBy: spacing.small }} modifiers={[fillMaxWidth()]}>
      <Text style={typography.body} color={error ? colors.error : colors.onSurface}>
        {t('photo.count', { count: photos.length, max: MAX_PHOTOS })}
      </Text>
      <Text color={colors.onSurfaceVariant}>{t('photo.firstIsMain')}</Text>

      {photos.length > 0 && (
        <Row horizontalArrangement={{ spacedBy: spacing.small }} modifiers={[fillMaxWidth(), horizontalScroll()]}>
          {photos.map((photo, index) => {
            const photoError = photoErrors[photo.key];
            return (
              <Column key={photo.key} horizontalAlignment="center" modifiers={[width(THUMB)]}>
                <Image
                  source={{ uri: photo.uri }}
                  contentScale="crop"
                  contentDescription={t('photo.number', { number: index + 1 })}
                  modifiers={[
                    size(THUMB, THUMB),
                    clip(Shapes.RoundedCorner(12)),
                    ...(photoError ? [border(2, colors.error)] : []),
                  ]}
                />
                <Row verticalAlignment="center">
                  <IconButton enabled={editable && index > 0} onClick={() => move(index, index - 1)}>
                    <Icon source={ChevronLeft} size={24} contentDescription={t('photo.moveLeft')} />
                  </IconButton>
                  <IconButton enabled={editable} onClick={() => remove(photo.key)}>
                    <Icon source={Close} size={24} contentDescription={t('photo.delete')} />
                  </IconButton>
                  <IconButton enabled={editable && index < photos.length - 1} onClick={() => move(index, index + 1)}>
                    <Icon source={ChevronRight} size={24} contentDescription={t('photo.moveRight')} />
                  </IconButton>
                </Row>
                {index === 0 && <Text color={colors.primary}>{t('photo.main')}</Text>}
                {photoError && <Text color={colors.error}>{photoError}</Text>}
              </Column>
            );
          })}
        </Row>
      )}

      {processing && <LinearProgressIndicator modifiers={[fillMaxWidth()]} />}

      <Row horizontalArrangement={{ spacedBy: spacing.small }} modifiers={[fillMaxWidth()]}>
        <OutlinedButton enabled={canAdd} modifiers={[weight(1)]} onClick={() => void pickFromGallery()}>
          <Icon source={AddPhoto} size={18} />
          <Text>{t('photo.gallery')}</Text>
        </OutlinedButton>
        <OutlinedButton enabled={canAdd} modifiers={[weight(1)]} onClick={() => void takePhoto()}>
          <Icon source={PhotoCamera} size={18} />
          <Text>{t('photo.camera')}</Text>
        </OutlinedButton>
      </Row>

      {message && <Text color={colors.error}>{message}</Text>}
    </Column>
  );
}
