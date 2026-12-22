import { isAxiosError } from 'axios';

import { getErrorDetail } from './accountBlock';
import { api, getAuthStatus, getErrorMessage, subscribeAuth } from './client';

// ---- Dane zalogowanego użytkownika (wspólne dla wszystkich ekranów, hook: src/hooks/useCurrentUser.ts) ----

export type CurrentUser = {
  id: string | null;
  /** `null`, dopóki GET /api/user/me nie odpowie 200 (działa tylko dla zweryfikowanych kont). */
  email: string | null;
  /** Ścieżka względna (`/media/avatars/...`, pełny adres daje `mediaUrl()`) albo `null` = brak zdjęcia. */
  avatarUrl: string | null;
  /** Dane z profilu; `null`, gdy profilu nie ma albo backend ich jeszcze nie zwraca. */
  username: string | null;
  firstName: string | null;
  lastName: string | null;
  className: string | null;
};

const EMPTY_USER: CurrentUser = {
  id: null,
  email: null,
  avatarUrl: null,
  username: null,
  firstName: null,
  lastName: null,
  className: null,
};

let currentUser = EMPTY_USER;
// Rośnie przy każdej zmianie spoza /me; odpowiedź /me wysłana przed zmianą jest już nieaktualna.
let version = 0;
const listeners = new Set<() => void>();

export function getCurrentUser(): CurrentUser {
  return currentUser;
}

export function subscribeCurrentUser(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function setCurrentUser(next: CurrentUser) {
  const keys = Object.keys(next) as (keyof CurrentUser)[];
  if (keys.every((key) => next[key] === currentUser[key])) return;
  currentUser = next;
  listeners.forEach((listener) => listener());
}

function setAvatarUrl(avatarUrl: string | null) {
  version += 1;
  setCurrentUser({ ...currentUser, avatarUrl });
}

subscribeAuth(() => {
  if (getAuthStatus() === 'signedIn') return;
  version += 1;
  setCurrentUser(EMPTY_USER);
});

type MeResponse = {
  id: string;
  email: string;
  avatar_url?: string | null;
  username?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  class_name?: string | null;
};

/** GET /api/user/me; wynik trafia do wspólnego stanu użytkownika. */
export async function fetchCurrentUser(): Promise<void> {
  const requestVersion = version;
  const { data } = await api.get<MeResponse>('/api/user/me');
  if (requestVersion !== version) return;
  setCurrentUser({
    id: data.id,
    email: data.email,
    avatarUrl: data.avatar_url ?? null,
    username: data.username ?? null,
    firstName: data.first_name ?? null,
    lastName: data.last_name ?? null,
    className: data.class_name ?? null,
  });
}

// ---- Publiczny profil innej osoby (GET /api/user/{id}) ----

export type PublicProfile = {
  id: string;
  /** UTC bez strefy; parsuj przez `parseServerDate()`. */
  created_at: string;
  username: string | null;
  class_name: string | null;
  avatar_url: string | null;
  /** Czy ja zablokowałem tę osobę. */
  is_blocked: boolean;
};

/** 404 = konto nie istnieje albo jest zbanowane. */
export async function fetchPublicProfile(userId: string): Promise<PublicProfile> {
  const { data } = await api.get<PublicProfile>(`/api/user/${encodeURIComponent(userId)}`);
  return data;
}

// ---- Zdjęcie profilowe ----

/** Dodaje albo podmienia zdjęcie. `uri` to lokalny plik JPEG (z `pickAvatar()`). */
export async function uploadAvatar(uri: string): Promise<void> {
  const requestVersion = version;
  const form = new FormData();
  // Plik w stylu React Native; typ się nie zgadza z webowym Blob, stąd rzutowanie.
  form.append('image', { uri, name: 'avatar.jpg', type: 'image/jpeg' } as unknown as Blob);
  // Bez ręcznego Content-Type: platforma sama dopisze boundary.
  const { data } = await api.put<{ avatar_url: string }>('/api/user/profile/avatar', form, { timeout: 30_000 });
  // Użytkownik mógł się w tym czasie wylogować.
  if (requestVersion === version) setAvatarUrl(data.avatar_url);
}

export async function deleteAvatar(): Promise<void> {
  const requestVersion = version;
  await api.delete('/api/user/profile/avatar');
  if (requestVersion === version) setAvatarUrl(null);
}

export function getAvatarErrorMessage(error: unknown, fallback: string): string {
  switch (getErrorDetail(error)?.code) {
    case 'PROFILE_NOT_FOUND':
      return 'Najpierw uzupełnij profil, a potem dodaj zdjęcie.';
    case 'IMAGE_TOO_LARGE':
      return 'Zdjęcie jest za duże (maks. 10 MB). Wybierz inne.';
    case 'INVALID_IMAGE':
      return 'Nieprawidłowy plik. Dozwolone są tylko zdjęcia JPEG, PNG i WebP.';
  }
  // 413 może też zwrócić serwer pośredniczący, bez kodu w treści.
  if (isAxiosError(error) && error.response?.status === 413) return 'Zdjęcie jest za duże (maks. 10 MB). Wybierz inne.';
  return getErrorMessage(error, fallback);
}
