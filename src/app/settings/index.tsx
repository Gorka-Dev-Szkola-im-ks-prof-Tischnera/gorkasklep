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
import { useRouter, type Href } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { signOut } from '../../api/session';
import { layout, useAppTheme } from '../../theme';
import NavigatorBar from '@/ui/NavigatorBar';

type SettingsItem = {
    title: string;
    subtitle: string;
    onPress: () => void;
    danger?: boolean;
};

export default function Settings() {
    const router = useRouter();
    const { scheme, colors } = useAppTheme();

    // Po wylogowaniu Stack.Protected w _layout.tsx sam przeniesie na ekran startowy.
    async function logout() {
        await signOut();
    }

    const items: SettingsItem[] = [
        {
            title: 'Użytkownik',
            subtitle: 'Zarządzaj swoim profilem',
            onPress: () => console.log('Użytkownik'),
        },
        {
            title: 'Bezpieczeństwo',
            subtitle: 'Hasło i zabezpieczenia konta',
            onPress: () => console.log('Bezpieczeństwo'),
        },
        {
            title: 'Powiadomienia',
            subtitle: 'Zarządzaj powiadomieniami',
            onPress: () => console.log('Powiadomienia'),
        },
        {
            title: 'Urządzenia',
            subtitle: 'Zarządzaj zalogowanymi urządzeniami',
            onPress: () => router.push('/settings/devices' as Href),
        },
        {
            title: 'Wyloguj się',
            subtitle: 'Wyloguj się z obecnego urządzenia',
            onPress: logout,
            danger: true,
        },
    ];

    return (
        <View style={[layout.screen, { flex: 1, backgroundColor: colors.background }]}>
            {/* Lista – zajmuje całą wolną przestrzeń */}
            <ScrollView style={{ flex: 1 }}>
                <Host
                    matchContents={{ vertical: true }}
                    colorScheme={scheme}
                    style={{ width: '100%' }}
                >
                    <Column modifiers={[fillMaxWidth()]}>
                        {items.map((item) => (
                            <ListItem
                                key={item.title}
                                modifiers={[fillMaxWidth(), clickable(item.onPress)]}
                            >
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

            {/* Pasek nawigacji – przyklejony do dołu, pełna szerokość */}
            <Host
                matchContents={{ vertical: true }}
                colorScheme={scheme}
                style={{ width: '100%' }}
            >
                <NavigatorBar />
            </Host>
        </View>
    );
}