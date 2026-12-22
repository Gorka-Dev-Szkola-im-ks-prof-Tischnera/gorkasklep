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
import { useCurrentUser } from '@/hooks/useCurrentUser';
import { layout, useAppTheme } from '@/theme';
import { DISCORD_URL, openExternalLink, REPO_URL } from '@/utils/externalLinks';

type SettingsItem = {
    title: string;
    subtitle: string;
    onPress: () => void;
    danger?: boolean;
    /** Pokazuje zdjęcie profilowe z lewej strony. */
    avatar?: boolean;
};

export default function Settings() {
    const router = useRouter();
    const { scheme, colors } = useAppTheme();
    const { avatarUrl } = useCurrentUser();
    useAccountCheckOnFocus();

    // Po wylogowaniu Stack.Protected w _layout.tsx sam przeniesie na ekran startowy.
    async function logout() {
        await signOut();
    }

    const items: SettingsItem[] = [
        {
            title: 'Użytkownik',
            subtitle: 'Dane profilu, zdjęcie, hasło i połączone konta',
            onPress: () => router.push('/settings/profile'),
            avatar: true,
        },
        {
            title: 'Moje ogłoszenia',
            subtitle: 'Przeglądaj, edytuj i usuwaj swoje ogłoszenia',
            onPress: () => router.push('/settings/listings'),
        },
        {
            title: 'Polubione',
            subtitle: 'Ogłoszenia oznaczone serduszkiem',
            onPress: () => router.push('/settings/favorites'),
        },
        {
            title: 'Powiadomienia',
            subtitle: 'Zarządzaj powiadomieniami',
            onPress: () => console.log('Powiadomienia'),
        },
        {
            title: 'Zablokowani',
            subtitle: 'Osoby, które nie mogą do Ciebie pisać',
            onPress: () => router.push('/settings/blocked'),
        },
        {
            title: 'Urządzenia',
            subtitle: 'Zarządzaj zalogowanymi urządzeniami',
            onPress: () => router.push('/settings/devices'),
        },
        {
            title: 'Discord',
            subtitle: 'Dołącz do naszego serwera',
            onPress: () => void openExternalLink(DISCORD_URL),
        },
        {
            title: 'Kod źródłowy',
            subtitle: 'Repozytorium aplikacji na GitHubie',
            onPress: () => void openExternalLink(REPO_URL),
        },
        {
            title: 'Wyloguj się',
            subtitle: 'Wyloguj się z obecnego urządzenia',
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
