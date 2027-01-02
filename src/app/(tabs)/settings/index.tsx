import {
    Column,
    Host,
    ListItem,
    Text,
} from '@expo/ui/jetpack-compose';
import {
    clickable,
    fillMaxWidth,
} from '@expo/ui/jetpack-compose/modifiers';
import { useRouter } from 'expo-router';
import { ScrollView } from 'react-native';

import { mediaUrl } from '@/api/listings';
import { signOut } from '@/api/session';
import { Avatar } from '@/components/Avatar';
import { useAccountCheckOnFocus } from '@/hooks/useAccountCheck';
import { useLanguageLabel } from '@/hooks/useLanguageOptions';
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { useT } from '@/i18n';
import { layout, useAppTheme } from '@/theme';
import { DISCORD_URL, openExternalLink, PRIVACY_URL, REPO_URL, TERMS_URL } from '@/utils/externalLinks';

type SettingsItem = {
    title: string;
    subtitle: string;
    onPress: () => void;
    danger?: boolean;
    /** Pokazuje zdjęcie profilowe z lewej strony. */
    avatar?: boolean;
};

export default function Settings() {
    const t = useT();
    const router = useRouter();
    const { scheme, colors } = useAppTheme();
    const { avatarUrl } = useCurrentUser();
    const languageLabel = useLanguageLabel();
    useAccountCheckOnFocus();

    // Po wylogowaniu Stack.Protected w _layout.tsx sam przeniesie na ekran startowy.
    async function logout() {
        await signOut();
    }

    const items: SettingsItem[] = [
        {
            title: t('common.user'),
            subtitle: t('settings.userInfo'),
            onPress: () => router.push('/settings/profile'),
            avatar: true,
        },
        {
            title: t('listing.mine'),
            subtitle: t('settings.listingsInfo'),
            onPress: () => router.push('/settings/listings'),
        },
        {
            title: t('favorites.title'),
            subtitle: t('settings.favoritesInfo'),
            onPress: () => router.push('/settings/favorites'),
        },
        {
            title: t('settings.language'),
            subtitle: languageLabel,
            onPress: () => router.push('/settings/language'),
        },
        {
            title: t('settings.blocked'),
            subtitle: t('settings.blockedInfo'),
            onPress: () => router.push('/settings/blocked'),
        },
        {
            title: t('settings.devices'),
            subtitle: t('settings.devicesInfo'),
            onPress: () => router.push('/settings/devices'),
        },
        {
            title: 'Discord',
            subtitle: t('settings.discordInfo'),
            onPress: () => void openExternalLink(DISCORD_URL),
        },
        {
            title: t('settings.source'),
            subtitle: t('settings.sourceInfo'),
            onPress: () => void openExternalLink(REPO_URL),
        },
        {
            title: t('legal.terms'),
            subtitle: t('legal.termsInfo'),
            onPress: () => void openExternalLink(TERMS_URL),
        },
        {
            title: t('legal.privacy'),
            subtitle: t('legal.privacyInfo'),
            onPress: () => void openExternalLink(PRIVACY_URL),
        },
        {
            title: t('auth.signOut'),
            subtitle: t('settings.signOutInfo'),
            onPress: logout,
            danger: true,
        },
    ];

    return (
        <ScrollView style={[layout.screen, { backgroundColor: colors.background }]}>
            <Host matchContents={{ vertical: true }} colorScheme={scheme} style={layout.fullWidth}>
                <Column modifiers={[fillMaxWidth()]}>
                    {items.map((item) => (
                        <ListItem
                            key={item.title}
                            modifiers={[fillMaxWidth(), clickable(item.onPress)]}
                        >
                            {item.avatar && (
                                <ListItem.LeadingContent>
                                    <Avatar uri={avatarUrl ? mediaUrl(avatarUrl) : null} size={40} />
                                </ListItem.LeadingContent>
                            )}
                            <ListItem.HeadlineContent>
                                {item.danger ? (
                                    <Text color={colors.error}>{item.title}</Text>
                                ) : (
                                    <Text>{item.title}</Text>
                                )}
                            </ListItem.HeadlineContent>

                            <ListItem.SupportingContent>
                                <Text>{item.subtitle}</Text>
                            </ListItem.SupportingContent>

                            <ListItem.TrailingContent>
                                <Text>›</Text>
                            </ListItem.TrailingContent>
                        </ListItem>
                    ))}
                </Column>
            </Host>
        </ScrollView>
    );
}
