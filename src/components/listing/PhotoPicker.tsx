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
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { spacing, typography, useAppTheme } from '@/theme';
import { toUploadJpeg } from '@/utils/uploadImage';

export const MAX_PHOTOS = 10;

export type Photo = { key: string; uri: string };

type Props = {
  photos: Photo[];
  onChange: (photos: Photo[]) => void;
  /** Błąd całej listy (np. brak zdjęć). */
  error?: string;
  /** Błędy poszczególnych zdjęć, po `Photo.key`. */
  photoErrors: Record<string, string>;
  enabled: boolean;
};

const THUMB = 120;
let nextKey = 0;

/** Wybór zdjęć z galerii lub aparatu, miniatury z usuwaniem i zmianą kolejności. Renderuj w `Host`. */
export function PhotoPicker({ photos, onChange, error, photoErrors, enabled }: Props) {
  const { colors } = useAppTheme();
  const [processing, setProcessing] = useState(false);
  const [pickError, setPickError] = useState<string | null>(null);
  const remaining = MAX_PHOTOS - photos.length;
  // W trakcie przetwarzania lista jest zablokowana, bo addAssets dopisze zdjęcia do obecnej.
  const editable = enabled && !processing;
  const canAdd = editable && remaining > 0;

  const addAssets = async (assets: ImagePicker.ImagePickerAsset[]) => {
    if (assets.length === 0) return;
    setProcessing(true);
    setPickError(null);
    try {
      // Kolejno, żeby nie dekodować kilku dużych zdjęć naraz.
      const added: Photo[] = [];
      for (const asset of assets.slice(0, remaining)) {
        added.push({ key: `photo-${nextKey++}`, uri: await toUploadJpeg(asset.uri) });
      }
      onChange([...photos, ...added]);
      if (assets.length > remaining) setPickError(`Można dodać maksymalnie ${MAX_PHOTOS} zdjęć.`);
    } catch (err) {
      console.error('Nie udało się przygotować zdjęcia:', err);
      setPickError('Nie udało się przygotować zdjęcia. Wybierz inne.');
    } finally {
      setProcessing(false);
    }
  };

  const pickFromGallery = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      orderedSelection: true,
      quality: 1,
    });
    if (!result.canceled) await addAssets(result.assets);
  };

  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setPickError('Brak dostępu do aparatu. Zezwól na niego w ustawieniach systemu.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
    if (!result.canceled) await addAssets(result.assets);
  };

  const move = (from: number, to: number) => {
    const next = [...photos];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  };

  const remove = (key: string) => onChange(photos.filter((photo) => photo.key !== key));

  const message = pickError ?? error;

  return (
    <Column verticalArrangement={{ spacedBy: spacing.small }} modifiers={[fillMaxWidth()]}>
      <Text style={typography.body} color={error ? colors.error : colors.onSurface}>
        {`Zdjęcia (${photos.length}/${MAX_PHOTOS})`}
      </Text>
      <Text color={colors.onSurfaceVariant}>Pierwsze zdjęcie będzie zdjęciem głównym.</Text>

      {photos.length > 0 && (
        <Row horizontalArrangement={{ spacedBy: spacing.small }} modifiers={[fillMaxWidth(), horizontalScroll()]}>
          {photos.map((photo, index) => {
            const photoError = photoErrors[photo.key];
            return (
              <Column key={photo.key} horizontalAlignment="center" modifiers={[width(THUMB)]}>
                <Image
                  source={{ uri: photo.uri }}
                  contentScale="crop"
                  contentDescription={`Zdjęcie ${index + 1}`}
                  modifiers={[
                    size(THUMB, THUMB),
                    clip(Shapes.RoundedCorner(12)),
                    ...(photoError ? [border(2, colors.error)] : []),
                  ]}
                />
                <Row verticalAlignment="center">
                  <IconButton enabled={editable && index > 0} onClick={() => move(index, index - 1)}>
                    <Icon source={ChevronLeft} size={24} contentDescription="Przesuń w lewo" />
                  </IconButton>
                  <IconButton enabled={editable} onClick={() => remove(photo.key)}>
                    <Icon source={Close} size={24} contentDescription="Usuń zdjęcie" />
                  </IconButton>
                  <IconButton enabled={editable && index < photos.length - 1} onClick={() => move(index, index + 1)}>
                    <Icon source={ChevronRight} size={24} contentDescription="Przesuń w prawo" />
                  </IconButton>
                </Row>
                {index === 0 && <Text color={colors.primary}>Główne</Text>}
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
          <Text>Galeria</Text>
        </OutlinedButton>
        <OutlinedButton enabled={canAdd} modifiers={[weight(1)]} onClick={() => void takePhoto()}>
          <Icon source={PhotoCamera} size={18} />
          <Text>Aparat</Text>
        </OutlinedButton>
      </Row>

      {message && <Text color={colors.error}>{message}</Text>}
    </Column>
  );
}
