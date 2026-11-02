/* eslint-disable import/no-named-as-default-member */
import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { getAccessToken, setAccessToken } from '../api/client';

async function testAccessToken(): Promise<boolean> {
  const accessToken = getAccessToken();
  console.log('Testing access token...', accessToken);
  if (!accessToken) {
    console.log('No access token found.');
    return false;
  }

  const apiUrl = process.env.EXPO_PUBLIC_API_URL;
  if (!apiUrl) {
    console.warn('EXPO_PUBLIC_API_URL is not set. Cannot test access token.');
    return false;
  }

  try {
    const response = await axios.get(`${apiUrl}/api/me`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    console.log('Access token is valid. User data:', response.data);
    return true;
  } catch (error) {
    console.error('Access token validation failed:', error);
    return false;
  }
}

async function testRefreshToken(): Promise<boolean> {
  try {
    const refreshToken = await SecureStore.getItemAsync('refreshToken');
    if (!refreshToken) {
      console.log('No refresh token found.');
      return false;
    }

    console.log('Refresh token is present. You can add further validation here if needed.');
    const apiUrl = process.env.EXPO_PUBLIC_API_URL;
    if (!apiUrl) {
      console.warn('EXPO_PUBLIC_API_URL is not set. Cannot test refresh token.');
      return false;
    }

    const response = await axios.post(
      `${apiUrl}/api/auth/session_token`,
      '',
      {
        headers: {
          'refresh-token': refreshToken,
        },
      },
    );

    setAccessToken(response.data.access_token);
    await SecureStore.setItemAsync('refreshToken', response.data.refresh_token);

    console.log('Refresh token is valid. New access token:', response.data.access_token);
    return true;
  } catch (error) {
    if(axios.isAxiosError(error) && error.response?.status === 401) {
      console.log('Refresh token is invalid or expired. Deleting refresh token from SecureStore.');
      await SecureStore.deleteItemAsync('refreshToken');
    } else {
      console.error('Error while validating refresh token:', error);
    }

    return false;
  }
}

export default async function Startup() {
  const [isAccessTokenValid, isRefreshTokenValid] = await Promise.all([
    testAccessToken(),
    testRefreshToken(),
  ]);

  if (!isAccessTokenValid && !isRefreshTokenValid) {
    console.log('Neither access token nor refresh token is valid. Redirecting to login.');
    // Here you can add logic to redirect the user to the login screen.
    return false;
  } else {
    console.log('At least one token is valid. Proceeding with app startup.');
    // Here you can add logic to proceed with the app startup.
    return true;
  }
}       