import { View } from 'react-native';

import { CenteredMessage } from '@/components/CenteredMessage';
import { ListingList } from '@/components/listing/ListingList';
import { useAccountCheckOnFocus } from '@/hooks/useAccountCheck';
import { usePagedListings } from '@/hooks/usePagedListings';
import { layout, useAppTheme } from '@/theme';

export default function Home() {
  const { colors } = useAppTheme();
  // Dłuższej listy `usePagedListings` nie odświeża po powrocie, więc blokadę konta sprawdzamy osobno.
  useAccountCheckOnFocus();
  const listings = usePagedListings({ sort: 'newest' });

  return (
    <View style={[layout.screen, { backgroundColor: colors.background }]}>
      <ListingList grid listings={listings} empty={<CenteredMessage message="Nie ma jeszcze żadnych ogłoszeń." />} />
    </View>
  );
}
