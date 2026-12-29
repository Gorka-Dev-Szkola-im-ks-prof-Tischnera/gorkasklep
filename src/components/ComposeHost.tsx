import { Host as NativeHost } from '@expo/ui/jetpack-compose';
import type { ComponentProps } from 'react';

import { useAppTheme } from '@/theme';

/** `Host` z Jetpack Compose w kolorach aplikacji zamiast Material You. Importuj go tylko z wersji na Androida. */
export function Host(props: ComponentProps<typeof NativeHost>) {
  const { colors } = useAppTheme();
  const { card, field, successContainer, onSuccessContainer, ...roles } = colors;
  return <NativeHost seedColor={colors.primary} colorOverrides={roles} {...props} />;
}
