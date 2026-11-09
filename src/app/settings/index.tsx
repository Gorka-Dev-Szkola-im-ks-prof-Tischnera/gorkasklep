import { Button, Column, Host, Text } from '@expo/ui/jetpack-compose';
import { useRouter } from "expo-router";
import { getAccessToken, setAccessToken } from "../../api/client";
import { clearRefreshToken, readRefreshToken } from "../../api/refreshToken";

export default function  Settings() {
    const router = useRouter();
    async function logout() {
        const token = getAccessToken();
        if (token) {
            setAccessToken(null);
        }
        const refreshToken = readRefreshToken();
        if (await refreshToken) {
            clearRefreshToken();
        }
        router.push('/');
    }

    return (
    <Host matchContents>
        <Column>
            <Text>Settings</Text>
            <Button onClick={logout}>
                <Text>Wyloguj mnie</Text>
            </Button>
        </Column>
    </Host>
);
}
  