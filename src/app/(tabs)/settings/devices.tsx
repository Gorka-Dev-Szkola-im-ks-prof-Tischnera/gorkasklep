import { Ionicons } from '@expo/vector-icons';
import { Button, Host, Text as ComposeText } from '@expo/ui/jetpack-compose';
import type { MaterialColors } from '@expo/ui/jetpack-compose';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import Toast from 'react-native-toast-message';
import { api, getErrorMessage } from '@/api/client';
import { useAppTheme } from '@/theme';

type Device = {
  id: string;
  device_name: string | null;
  device_type: 'android' | 'ios' | string | null;
  is_this_device: boolean;
  is_logged_out: boolean;
};

function DeviceIcon({ type, color }: { type: string | null; color: string }) {
  const name =
    type === 'android'
      ? 'logo-android'
      : type === 'ios' || type === 'apple' || type === 'macos'
        ? 'logo-apple'
        : 'help-circle-outline';
  return <Ionicons name={name} size={28} color={color} />;
}

function DeviceListItem({
  device,
  colors,
  scheme,
  onLogout,
}: {
  device: Device;
  colors: MaterialColors;
  scheme: 'light' | 'dark';
  onLogout: (deviceId: string) => void;
}) {
  const isThis = device.is_this_device;

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        marginHorizontal: 16,
        marginVertical: 6,
        borderRadius: 12,
        backgroundColor: isThis ? colors.primaryContainer : colors.surfaceContainer,
        opacity: device.is_logged_out ? 0.6 : 1,
      }}
    >
      <DeviceIcon
        type={device.device_type}
        color={isThis ? colors.onPrimaryContainer : colors.onSurfaceVariant}
      />

      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text
          style={{
            fontSize: 16,
            fontWeight: '600',
            color: isThis ? colors.onPrimaryContainer : colors.onSurface,
          }}
        >
          {device.device_name ?? 'Nieznane urządzenie'}
        </Text>
        {isThis && (
          <Text style={{ fontSize: 12, color: colors.onPrimaryContainer }}>To urządzenie</Text>
        )}
      </View>

      {!isThis && (
        <Host matchContents colorScheme={scheme}>
          <Button enabled={!device.is_logged_out} onClick={() => onLogout(device.id)}>
            <ComposeText>{device.is_logged_out ? 'Wylogowano' : 'Wyloguj'}</ComposeText>
          </Button>
        </Host>
      )}
    </View>
  );
}

export default function DevicesScreen() {
  const { scheme, colors } = useAppTheme();
  const [devices, setDevices] = useState<Device[]>([]);

  const loadDevices = useCallback(async () => {
    const response = await api.get<Device[]>('/api/user/devices');
    return response.data;
  }, []);

  // Przy każdym wejściu na ekran: np. zmiana hasła wylogowuje pozostałe urządzenia.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      loadDevices()
        .then((list) => {
          if (active) setDevices(list);
        })
        .catch((error) => {
          console.error('Błąd pobierania urządzeń', error);
          Toast.show({
            type: 'error',
            text1: 'Nie udało się pobrać urządzeń',
            text2: getErrorMessage(error, 'Spróbuj ponownie'),
          });
        });
      return () => {
        active = false;
      };
    }, [loadDevices]),
  );

  async function logoutDevice(deviceId: string) {
    try {
      await api.delete('/api/auth/logout/device', { headers: { 'session-id': deviceId } });
      // Backend zwraca wylogowane sesje jako „Wylogowano”; robimy tak samo zamiast usuwać z listy.
      setDevices((prev) => prev.map((d) => (d.id === deviceId ? { ...d, is_logged_out: true } : d)));
    } catch (error) {
      console.error('Błąd wylogowania urządzenia', error);
      Toast.show({
        type: 'error',
        text1: 'Nie udało się wylogować urządzenia',
        text2: getErrorMessage(error, 'Spróbuj ponownie'),
      });
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={devices}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingVertical: 8 }}
        renderItem={({ item }) => (
          <DeviceListItem device={item} colors={colors} scheme={scheme} onLogout={logoutDevice} />
        )}
      />
    </View>
  );
}
