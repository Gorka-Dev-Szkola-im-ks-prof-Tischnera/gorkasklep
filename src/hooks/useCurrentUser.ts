import { useSyncExternalStore } from 'react';

import { getCurrentUser, subscribeCurrentUser } from '@/api/user';

/** E-mail i zdjęcie zalogowanego użytkownika; odświeża je `checkAccount()` i każda zmiana zdjęcia. */
export function useCurrentUser() {
  return useSyncExternalStore(subscribeCurrentUser, getCurrentUser);
}
