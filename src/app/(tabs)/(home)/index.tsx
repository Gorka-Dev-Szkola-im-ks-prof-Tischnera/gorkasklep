import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Category, ListingSummary } from '@/api/listings';
import { Bloom } from '@/components/Bloom';
import { CenteredMessage } from '@/components/CenteredMessage';
import { CategoryTiles } from '@/components/listing/CategoryTiles';
import { ListingDeck } from '@/components/listing/ListingDeck';
import { ListingList } from '@/components/listing/ListingList';
import { Pill } from '@/components/Pill';
import { Text } from '@/components/Text';
import { useAccountCheckOnFocus } from '@/hooks/useAccountCheck';
import { useListingCategories } from '@/hooks/useListingCategories';
import { usePagedListings } from '@/hooks/usePagedListings';
import { useScreenLayout } from '@/hooks/useScreenLayout';
import { setSearchCriteria } from '@/hooks/useSearchCriteria';
import { useT } from '@/i18n';
import { bloomAt } from '@/palette';
import { layout, useAppTheme } from '@/theme';

const DECK_SIZE = 6;

export default function Home() {
  const t = useT();
  const { colors } = useAppTheme();
  const isFocused = useIsFocused();
  // Dłuższej listy `usePagedListings` nie odświeża po powrocie, więc blokadę konta sprawdzamy osobno.
  useAccountCheckOnFocus();
  const listings = usePagedListings({ sort: 'newest' });
  const { categories } = useListingCategories();
  const [heroHeight, setHeroHeight] = useState(0);
  const [offset, setOffset] = useState(0);
  // Jasne ikony paska stanu są czytelne tylko nad ciemnym tłem.
  const overHero = offset < heroHeight - 40;

  const openCategory = (categoryId?: number) => {
    setSearchCriteria({ categoryId });
    router.navigate('/search');
  };

  return (
    <View style={[layout.screen, { backgroundColor: colors.background }]}>
      {isFocused && <StatusBar style={overHero ? 'light' : 'auto'} />}
      <ListingList
        grid
        underStatusBar
        onScrollOffset={setOffset}
        listings={listings}
        header={
          <View>
            <View onLayout={(event) => setHeroHeight(event.nativeEvent.layout.height)}>
              <Hero listings={listings.items.slice(0, DECK_SIZE)} />
            </View>
            <Browse categories={categories} onSelect={openCategory} />
          </View>
        }
        empty={<CenteredMessage art={require('../../../../assets/art/box.webp')} message={t('listing.none')} />}
      />
    </View>
  );
}

function Hero({ listings }: { listings: ListingSummary[] }) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width, left, right } = useScreenLayout();
  const [index, setIndex] = useState(0);
  // Po odświeżeniu lista może być krótsza.
  const active = Math.min(index, Math.max(listings.length - 1, 0));

  return (
    // Lista nie zwraca kategorii ogłoszeń, więc kolory idą po kolei.
    <Bloom
      colors={bloomAt(active)}
      style={{ paddingTop: insets.top + 8, paddingBottom: 28, borderBottomLeftRadius: 36, borderBottomRightRadius: 36 }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingLeft: left + 16,
          paddingRight: right + 16,
        }}
      >
        <Image
          source={require('../../../../assets/art/logo-dark.png')}
          contentFit="contain"
          accessibilityLabel="Gorka Market"
          style={{ width: 74, height: 48 }}
        />
        <Pressable
          onPress={() => router.navigate('/search')}
          accessibilityRole="button"
          accessibilityLabel={t('search.find')}
          style={{
            width: 50,
            height: 50,
            borderRadius: 25,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: 'rgba(255, 255, 255, 0.18)',
          }}
        >
          <Ionicons name="search" size={23} color="white" />
        </Pressable>
      </View>
      <Text style={{ marginTop: 10, textAlign: 'center', fontSize: 16, fontWeight: '600', color: 'white' }}>
        {t('home.new')}
      </Text>
      <Text
        accessibilityRole="header"
        style={{
          alignSelf: 'center',
          maxWidth: 330,
          marginTop: 6,
          paddingHorizontal: 16,
          textAlign: 'center',
          fontSize: 42,
          lineHeight: 45,
          fontWeight: '700',
          letterSpacing: -1.8,
          color: 'white',
        }}
      >
        {t('home.headline')}
      </Text>
      {listings.length > 0 && (
        <>
          <View style={{ marginTop: 24 }}>
            <ListingDeck listings={listings} width={width} onIndexChange={setIndex} />
          </View>
          <View style={{ alignSelf: 'center', width: '100%', maxWidth: 420, marginTop: 20, paddingHorizontal: 16 }}>
            <Pill
              label={t('home.see')}
              onPress={() => router.push({ pathname: '/listing/[id]', params: { id: listings[active].id } })}
            />
          </View>
        </>
      )}
    </Bloom>
  );
}

function Browse({ categories, onSelect }: { categories: Category[]; onSelect: (categoryId?: number) => void }) {
  const t = useT();
  const { left, right } = useScreenLayout();
  const sides = { paddingLeft: left + 16, paddingRight: right + 16 };
  return (
    <View style={{ paddingTop: 32 }}>
      {categories.length > 0 && (
        <View style={{ marginBottom: 32 }}>
          <View style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, sides]}>
            <Title>{t('home.browse')}</Title>
            <Pressable onPress={() => onSelect()} accessibilityRole="button" hitSlop={12}>
              <AllLabel />
            </Pressable>
          </View>
          <CategoryTiles categories={categories} onSelect={(category) => onSelect(category.id)} />
        </View>
      )}
      <View style={sides}>
        <Title>{t('home.latest')}</Title>
      </View>
    </View>
  );
}

function AllLabel() {
  const t = useT();
  const { colors } = useAppTheme();
  return (
    <Text style={{ fontSize: 16, fontWeight: '600', textDecorationLine: 'underline', color: colors.onBackground }}>
      {t('home.all')}
    </Text>
  );
}

function Title({ children }: { children: string }) {
  const { colors } = useAppTheme();
  return (
    <Text
      accessibilityRole="header"
      style={{ flexShrink: 1, fontSize: 26, fontWeight: '700', letterSpacing: -0.9, color: colors.onBackground }}
    >
      {children}
    </Text>
  );
}
