import { create } from 'axios';

export const api = create({
  baseURL: process.env.EXPO_PUBLIC_API_URL,
  timeout: 15_000,
});

let accessToken: string | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

// Access token lives in memory; refresh token is persisted separately in SecureStore.
export function setAccessToken(token: string | null) {
  accessToken = token;
  if (token) api.defaults.headers.common.Authorization = `Bearer ${token}`;
  else delete api.defaults.headers.common.Authorization;
}
