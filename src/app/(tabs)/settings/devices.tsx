import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState, type ComponentProps } from 'react';
import { FlatList, View } from 'react-native';
import Toast from 'react-native-toast-message';
import { Text } from '@/components/Text';
import { api, getErrorMessage } from '@/api/client';
import { ActionButton } from '@/components/ActionButton';
import { useScreenLayout } from '@/hooks/useScreenLayout';
import { translate, useT } from '@/i18n';
import type { AppColors } from '@/palette';
import { useAppTheme } from '@/theme';

type Device = {
  id: string;
  device_name: string | null;
  /** Np. „android”, „ios”, „windows”; pełna lista w `DEVICE_ICONS`. */
  device_type: string | null;
  is_this_device: boolean;
  is_logged_out: boolean;
};

// Typ podaje urządzenie przy logowaniu: aplikacja wysyła `Platform.OS`, a panel administracyjny nazwę systemu.
const DEVICE_ICONS: Record<string, ComponentProps<typeof Ionicons>['name']> = {
  android: 'logo-android',
  ios: 'logo-apple',
  apple: 'logo-apple',
  mac: 'logo-apple',
  macos: 'logo-apple',
  windows: 'logo-windows',
  linux: 'logo-tux',
  web: 'globe-outline',
};

function DeviceIcon({ type, color }: { type: string | null; color: string }) {
  return <Ionicons name={DEVICE_ICONS[type?.toLowerCase() ?? ''] ?? 'help-circle-outline'} size={28} color={color} />;
}

function DeviceListItem({
  device,
  colors,
  onLogout,
}: {
  device: Device;
  colors: AppColors;
  onLogout: (deviceId: string) => void;
}) {
  const t = useT();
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
          {device.device_name ?? t('devices.unknown')}
        </Text>
        {isThis && (
          <Text style={{ fontSize: 12, color: colors.onPrimaryContainer }}>{t('devices.this')}</Text>
        )}
      </View>

      {!isThis && (
        <ActionButton
          enabled={!device.is_logged_out}
          label={device.is_logged_out ? t('devices.signedOut') : t('devices.signOut')}
          onPress={() => onLogout(device.id)}
        />
      )}
    </View>
  );
}

export default function DevicesScreen() {
  const t = useT();
  const { colors } = useAppTheme();
  const { readable } = useScreenLayout();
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
          Toast.show({
            type: 'error',
            text1: translate('devices.loadFailed'),
            text2: getErrorMessage(error, translate('common.retry')),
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
      Toast.show({
        type: 'error',
        text1: t('devices.signOutFailed'),
        text2: getErrorMessage(error, t('common.retry')),
      });
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={devices}
        keyExtractor={(item) => item.id}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[readable, { paddingVertical: 8 }]}
        renderItem={({ item }) => (
          <DeviceListItem device={item} colors={colors} onLogout={logoutDevice} />
        )}
      />
    </View>
  );
}
