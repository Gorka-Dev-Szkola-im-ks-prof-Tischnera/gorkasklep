import { Text } from '@/components/Text';
import type { ListingStatus } from '@/api/listings';
import { useT, type Translate } from '@/i18n';
import type { AppColors } from '@/palette';
import { useAppTheme } from '@/theme';

function badgeStyle(status: ListingStatus, colors: AppColors, t: Translate) {
  switch (status) {
    case 'accepted':
      return { label: t('listing.published'), background: colors.successContainer, color: colors.onSuccessContainer };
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
        fontSize: 13,
        fontWeight: '600',
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 13,
        overflow: 'hidden',
        backgroundColor: badge.background,
        color: badge.color,
      }}
    >
      {badge.label}
    </Text>
  );
}
