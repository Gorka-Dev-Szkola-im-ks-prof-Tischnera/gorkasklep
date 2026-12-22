import type { MaterialColors } from '@expo/ui/jetpack-compose';
import { Text } from 'react-native';

import type { ListingStatus } from '@/api/listings';
import { useAppTheme } from '@/theme';

function badgeStyle(status: ListingStatus, colors: MaterialColors) {
  switch (status) {
    case 'accepted':
      return { label: 'Opublikowane', background: colors.primaryContainer, color: colors.onPrimaryContainer };
    case 'rejected':
      return { label: 'Odrzucone', background: colors.errorContainer, color: colors.onErrorContainer };
    default:
      return { label: 'Czeka na weryfikację', background: colors.tertiaryContainer, color: colors.onTertiaryContainer };
  }
}

/** Status weryfikacji własnego ogłoszenia. */
export function StatusBadge({ status }: { status: ListingStatus }) {
  const { colors } = useAppTheme();
  const badge = badgeStyle(status, colors);
  return (
    <Text
      style={{
        alignSelf: 'flex-start',
        fontSize: 12,
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 8,
        overflow: 'hidden',
        backgroundColor: badge.background,
        color: badge.color,
      }}
    >
      {badge.label}
    </Text>
  );
}
