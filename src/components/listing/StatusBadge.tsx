import type { MaterialColors } from '@expo/ui/jetpack-compose';
import { Text } from 'react-native';

import type { ListingStatus } from '@/api/listings';
import { useT, type Translate } from '@/i18n';
import { useAppTheme } from '@/theme';

function badgeStyle(status: ListingStatus, colors: MaterialColors, t: Translate) {
  switch (status) {
    case 'accepted':
      return { label: t('listing.published'), background: colors.primaryContainer, color: colors.onPrimaryContainer };
    case 'rejected':
      return { label: t('listing.rejected'), background: colors.errorContainer, color: colors.onErrorContainer };
    default:
      return { label: t('listing.pending'), background: colors.tertiaryContainer, color: colors.onTertiaryContainer };
  }
}

/** Status weryfikacji własnego ogłoszenia. */
export function StatusBadge({ status }: { status: ListingStatus }) {
  const t = useT();
  const { colors } = useAppTheme();
  const badge = badgeStyle(status, colors, t);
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
