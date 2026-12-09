import { View, Text, Pressable, FlatList } from 'react-native';
// @ts-expect-error path alias or untyped module
import { Ionicons } from '@expo/vector-icons'; 
import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';
import { getAccessToken } from '@/api/client';
import NavigatorBar from '@/ui/NavigatorBar';
import { Host } from '@expo/ui/jetpack-compose';
import { useAppTheme } from '../../theme';
import { Button } from '@expo/ui/jetpack-compose';

type Device = {
  id: string;
  device_name: string;
  device_type: 'android' | 'ios' | string;
  is_this_device: boolean;
  is_logged_out: boolean;
};

function DeviceIcon({ type, color }: { type: string; color: string }) {
  const name =
    type === 'android'
      ? 'logo-android'
      : type === 'ios' || type === 'apple'
        ? 'logo-apple'
        : 'help-circle-outline';
  return <Ionicons name={name} size={28} color={color} />;
}

function DeviceListItem({
  device,
  colors,
  onLogout,
}: {
  device: Device;
  colors: any;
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
        backgroundColor: isThis ? 'rgba(76, 175, 80, 0.15)' : colors.card ?? 'rgba(128,128,128,0.1)',
        borderWidth: isThis ? 1 : 0,
        borderColor: 'rgba(76, 175, 80, 0.5)',
      }}
    >
      <DeviceIcon type={device.device_type} color={colors.text ?? '#888'} />

      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={{ fontSize: 16, fontWeight: '600', color: colors.text }}>
          {device.device_name}
        </Text>
        {isThis && (
          <Text style={{ fontSize: 12, color: '#4CAF50' }}>To urządzenie</Text>
        )}
      </View>

{!isThis && (
  <Host matchContents>
    {device.is_logged_out ? (
      <Button enabled={false} onClick={() => {}}>
        <Text>Wylogowano</Text>
      </Button>
    ) : (
      <Button onClick={() => onLogout(device.id)}>
        <Text>Wyloguj</Text>
      </Button>
    )}
  </Host>
)}
    </View>
  );
}

export default function DevicesScreen() {
  const { scheme, colors } = useAppTheme();
  const apiUrl = process.env.EXPO_PUBLIC_API_URL;
  const [devices, setDevices] = useState<Device[]>([]);

  const getListDevices = useCallback(async () => {
    try {
      const accessToken = getAccessToken();
      const response = await axios.get<Device[]>(`${apiUrl}api/user/devices`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      console.log('Devices fetched:', response.data);
      setDevices(response.data);
    } catch (e) {
      console.error('Błąd pobierania urządzeń', e);
    }
  }, [apiUrl]);

  async function logout_device(device_id: string) {
  try {
    const accessToken = getAccessToken();
    await axios.delete(`${apiUrl}api/auth/logout/device`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'session-id': device_id,
      },
    });
    setDevices((prev) => prev.filter((d) => d.id !== device_id));
  } catch (e) {
    console.error('Błąd wylogowania urządzenia', e);
  }
}

  useEffect(() => {
    getListDevices();
  }, [getListDevices]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <FlatList
        data={devices}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingVertical: 8 }}
        renderItem={({ item }) => (
          <DeviceListItem device={item} colors={colors} onLogout={logout_device} />
        )}
      />
      <Host matchContents={{ vertical: true }} colorScheme={scheme} style={{ width: '100%' }}>
        <NavigatorBar />
      </Host>
    </View>
  );
}