import { Ionicons } from '@expo/vector-icons';
import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState, type ComponentProps } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { signOut } from '@/api/session';
import { Bloom } from '@/components/Bloom';
import { Text } from '@/components/Text';
import { UserAvatar } from '@/components/UserAvatar';
import { useAccountCheckOnFocus } from '@/hooks/useAccountCheck';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useLanguageLabel } from '@/hooks/useLanguageOptions';
import { useScreenLayout } from '@/hooks/useScreenLayout';
import { useT } from '@/i18n';
import { BLOOMS } from '@/palette';
import { layout, useAppTheme } from '@/theme';
import { DISCORD_URL, openExternalLink, REPO_URL } from '@/utils/externalLinks';

type Row = {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  subtitle?: string;
  onPress: () => void;
  danger?: boolean;
};

/** Zakładka „Konto”, wspólna dla Androida i iOS. */
export default function Settings() {
  const t = useT();
  const { colors } = useAppTheme();
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { readable } = useScreenLayout();
  const { avatarUrl, username, firstName, lastName, className } = useCurrentUser();
  const languageLabel = useLanguageLabel();
  const [headerHeight, setHeaderHeight] = useState(0);
  const [overHeader, setOverHeader] = useState(true);
  useAccountCheckOnFocus();

  const fullName = [firstName, lastName].filter(Boolean).join(' ');
  const about = [fullName, className && t('profile.classValue', { name: className })].filter(Boolean).join(', ');

  const groups: Row[][] = [
    [
      {
        icon: 'person-outline',
        title: t('nav.profile'),
        subtitle: t('settings.userInfo'),
        onPress: () => router.push('/settings/profile'),
      },
      {
        icon: 'pricetag-outline',
        title: t('listing.mine'),
        subtitle: t('settings.listingsInfoShort'),
        onPress: () => router.push('/settings/listings'),
      },
      {
        icon: 'heart-outline',
        title: t('favorites.title'),
        subtitle: t('settings.favoritesInfo'),
        onPress: () => router.push('/settings/favorites'),
      },
    ],
    [
      {
        icon: 'globe-outline',
        title: t('settings.language'),
        subtitle: languageLabel,
        onPress: () => router.push('/settings/language'),
      },
      {
        icon: 'hand-left-outline',
        title: t('settings.blocked'),
        subtitle: t('settings.blockedInfo'),
        onPress: () => router.push('/settings/blocked'),
      },
      {
        icon: 'phone-portrait-outline',
        title: t('settings.devices'),
        subtitle: t('settings.devicesInfo'),
        onPress: () => router.push('/settings/devices'),
      },
    ],
    [
      {
        icon: 'logo-discord',
        title: 'Discord',
        subtitle: t('settings.discordInfo'),
        onPress: () => void openExternalLink(DISCORD_URL),
      },
      {
        icon: 'code-slash-outline',
        title: t('settings.source'),
        subtitle: t('settings.sourceInfo'),
        onPress: () => void openExternalLink(REPO_URL),
      },
    ],
    // Po wylogowaniu Stack.Protected w _layout.tsx sam przeniesie na ekran startowy.
    [{ icon: 'log-out-outline', title: t('auth.signOut'), onPress: () => void signOut(), danger: true }],
  ];

  return (
    <View style={[layout.screen, { backgroundColor: colors.background }]}>
      {isFocused && <StatusBar style={overHeader ? 'light' : 'auto'} />}
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        scrollEventThrottle={32}
        onScroll={(event) => setOverHeader(event.nativeEvent.contentOffset.y < headerHeight - 40)}
        contentContainerStyle={{ paddingBottom: 24 + (Platform.OS === 'ios' ? insets.bottom : 0) }}
      >
        <View onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}>
          <Bloom
            colors={BLOOMS.magenta}
            style={{
              alignItems: 'center',
              gap: 6,
              paddingTop: insets.top + 28,
              paddingBottom: 60,
              paddingHorizontal: 20,
            }}
          >
            <UserAvatar path={avatarUrl} username={username} size={96} />
            <Text
              accessibilityRole="header"
              style={{ marginTop: 8, fontSize: 34, fontWeight: '700', letterSpacing: -1.4, textAlign: 'center', color: 'white' }}
            >
              {username ?? t('nav.account')}
            </Text>
            {about !== '' && (
              <Text style={{ fontSize: 16, fontWeight: '600', textAlign: 'center', color: 'white' }}>{about}</Text>
            )}
          </Bloom>
        </View>
        <View
          style={{
            marginTop: -32,
            paddingTop: 20,
            gap: 12,
            borderTopLeftRadius: 36,
            borderTopRightRadius: 36,
            backgroundColor: colors.background,
            paddingLeft: readable.paddingLeft + 16,
            paddingRight: readable.paddingRight + 16,
          }}
        >
          {groups.map((rows) => (
            <View key={rows[0].title} style={{ overflow: 'hidden', borderRadius: 28, backgroundColor: colors.card }}>
              {rows.map((row, index) => (
                <SettingsRow key={row.title} row={row} divider={index > 0} />
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function SettingsRow({ row, divider }: { row: Row; divider: boolean }) {
  const { colors } = useAppTheme();
  const color = row.danger ? colors.error : colors.onSurface;
  return (
    <Pressable
      onPress={row.onPress}
      accessibilityRole="button"
      android_ripple={{ color: colors.outlineVariant }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        minHeight: 72,
        paddingHorizontal: 20,
        paddingVertical: 12,
        borderTopWidth: divider ? StyleSheet.hairlineWidth : 0,
        borderTopColor: colors.outlineVariant,
        opacity: pressed && Platform.OS === 'ios' ? 0.6 : 1,
      })}
    >
      <Ionicons name={row.icon} size={24} color={color} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: 16, fontWeight: '600', color }}>{row.title}</Text>
        {row.subtitle && <Text style={{ fontSize: 14, color: colors.onSurfaceVariant }}>{row.subtitle}</Text>}
      </View>
      {!row.danger && <Ionicons name="chevron-forward" size={18} color={colors.onSurfaceVariant} />}
    </Pressable>
  );
}
