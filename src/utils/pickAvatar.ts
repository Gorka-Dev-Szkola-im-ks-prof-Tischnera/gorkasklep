import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

// Serwer i tak zmniejsza zdjęcie do 512 px.
const MAX_SIDE = 1024;
const JPEG_QUALITY = 0.9;

/**
 * Zapisuje zdjęcie jako kwadratowy JPEG (serwer nie przyjmuje HEIC). Zwykle jest już wykadrowane
 * w galerii; jeśli system zwrócił inne proporcje, wycinamy środek.
 */
async function toAvatarJpeg(uri: string): Promise<string> {
  let image = await ImageManipulator.manipulate(uri, { maxWidth: MAX_SIDE, maxHeight: MAX_SIDE }).renderAsync();
  if (image.width !== image.height) {
    const side = Math.min(image.width, image.height);
    image = await ImageManipulator.manipulate(image)
      .crop({
        originX: Math.floor((image.width - side) / 2),
        originY: Math.floor((image.height - side) / 2),
        width: side,
        height: side,
      })
      .renderAsync();
  }
  const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: JPEG_QUALITY });
  return result.uri;
}

/** Wybór zdjęcia profilowego z galerii z kadrowaniem do kwadratu. `null`, gdy użytkownik zrezygnował. */
export async function pickAvatar(): Promise<string | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    // Tylko Android; na iOS ramka kadrowania zawsze jest kwadratem.
    aspect: [1, 1],
    quality: 1,
  });
  if (result.canceled || result.assets.length === 0) return null;
  return toAvatarJpeg(result.assets[0].uri);
}
