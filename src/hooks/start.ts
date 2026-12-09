/* eslint-disable import/no-named-as-default-member */
import axios from 'axios';
import { getAccessToken, setAccessToken } from '../api/client';
import { clearRefreshToken, readRefreshToken, saveRefreshToken } from '../api/refreshToken';
import Toast from 'react-native-toast-message';


async function testAccessToken(): Promise<boolean> {
  const accessToken = getAccessToken();
  if (!accessToken) {
    console.log('No access token found.');
    return false;
  }
  console.log('Access token found. Validating...');
  const apiUrl = process.env.EXPO_PUBLIC_API_URL;
  if (!apiUrl) {
    console.warn('EXPO_PUBLIC_API_URL is not set. Cannot test access token.');
    return false;
  }

  try {
    await axios.get(`${apiUrl}api/me`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
    return true;
  } catch (error) {
    if(axios.isAxiosError(error) && error.response?.status === 401) {
      console.log('Access token is invalid or expired. Attempting to refresh...');
    }
    else {
    console.error('Access token validation failed:', error);
    }
    return false;
  }
}

async function testRefreshToken(): Promise<boolean> {
  try {
    const refreshToken = await readRefreshToken();
    if (!refreshToken) {
      console.log('No refresh token found.');
      return false;
    }
    console.log('Refresh token found. Validating...');

    const apiUrl = process.env.EXPO_PUBLIC_API_URL;
    if (!apiUrl) {
      console.warn('EXPO_PUBLIC_API_URL is not set. Cannot test refresh token.');
      return false;
    }

    const response = await axios.post(
      `${apiUrl}api/auth/session_token`,
      '',
      {
        headers: {
          'refresh-token': refreshToken,
        },
      },
    );

    const { access_token, refresh_token } = response.data;
    if (typeof access_token !== 'string' || !access_token.trim() ||
        typeof refresh_token !== 'string' || !refresh_token.trim()) {
      throw new Error('Serwer nie zwrócił poprawnych tokenów.');
    }

    await saveRefreshToken(refresh_token);
    setAccessToken(access_token);

    return true;
  } catch (error) {
    if(axios.isAxiosError(error) && error.response?.status === 401) {
      console.log('Refresh token is invalid or expired. Deleting refresh token from SecureStore.');
            Toast.show({
  type: 'error',
  text1: 'Sesja wygasła',
  text2: 'Zaloguj się ponownie.',
});
      console.log('Toast shown: Sesja wygasła. Zaloguj się ponownie.');
      await clearRefreshToken();
    } else {
      console.error('Error while validating refresh token:', error);
    }

    return false;
  }
}

let startupInProgress: Promise<boolean> | undefined;

async function validateSession(): Promise<boolean> {
  return (await testAccessToken()) || (await testRefreshToken());
}

export default function Startup(): Promise<boolean> {
  startupInProgress ??= validateSession().finally(() => {
    startupInProgress = undefined;
  });
  return startupInProgress;
}
