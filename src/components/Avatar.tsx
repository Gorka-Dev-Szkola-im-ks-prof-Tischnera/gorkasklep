import AccountCircle from '@expo/material-symbols/account_circle.xml';
import { Icon, Image } from '@expo/ui/jetpack-compose';
import { clip, Shapes, size as sizeModifier } from '@expo/ui/jetpack-compose/modifiers';

import { useAppTheme } from '@/theme';

type Props = {
  /** Pełny adres albo lokalne URI; `null` pokazuje domyślny awatar. */
  uri: string | null;
  size: number;
};

/** Okrągłe zdjęcie profilowe. Renderuj wewnątrz `Host`. */
export function Avatar({ uri, size }: Props) {
  const { colors } = useAppTheme();
  if (!uri) {
    return <Icon source={AccountCircle} size={size} tint={colors.onSurfaceVariant} contentDescription="Domyślny awatar" />;
  }
  return (
    <Image
      // Nowy adres = nowy widok, żeby po podmianie nie mignęło poprzednie zdjęcie.
      key={uri}
      source={{ uri }}
      contentScale="crop"
      contentDescription="Zdjęcie profilowe"
      modifiers={[sizeModifier(size, size), clip(Shapes.Circle)]}
    />
  );
}
