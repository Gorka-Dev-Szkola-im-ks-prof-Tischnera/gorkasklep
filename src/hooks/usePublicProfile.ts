import { isAxiosError } from 'axios';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { getErrorMessage } from '@/api/client';
import { subscribeBlocks } from '@/api/moderation';
import { fetchPublicProfile, type PublicProfile } from '@/api/user';
import { translate } from '@/i18n';

type State = {
  /** Osoba, której dotyczy ten stan; inna niż bieżąca = trwa ładowanie. */
  userId: string | null;
  profile: PublicProfile | null;
  /** 404: konto nie istnieje albo jest zbanowane. */
  missing: boolean;
  error: string | null;
};

const EMPTY: State = { userId: null, profile: null, missing: false, error: null };

/** Publiczny profil z GET /api/user/{userId}. */
export function usePublicProfile(userId: string) {
  const [state, setState] = useState<State>(EMPTY);
  const loading = state.userId !== userId;

  // Stan zmieniamy dopiero w callbackach odpowiedzi.
  const load = useCallback(
    (isCurrent: () => boolean = () => true) =>
      fetchPublicProfile(userId)
        .then((profile) => {
          if (isCurrent()) setState({ userId, profile, missing: false, error: null });
        })
        .catch((err: unknown) => {
          if (!isCurrent()) return;
          const missing = isAxiosError(err) && err.response?.status === 404;
          setState((prev) => ({
            userId,
            missing,
            // Po nieudanym odświeżeniu zostają dane wczytane wcześniej.
            profile: !missing && prev.userId === userId ? prev.profile : null,
            error: missing ? null : getErrorMessage(err, translate('profile.loadFailed')),
          }));
        }),
    [userId],
  );

  // Przy każdym wejściu, bo profil mógł się zmienić.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void load(() => active);
      return () => {
        active = false;
      };
    }, [load]),
  );

  useEffect(
    () =>
      subscribeBlocks((changedId) => {
        if (changedId === userId) void load();
      }),
    [load, userId],
  );

  const current = loading ? EMPTY : state;
  return { profile: current.profile, missing: current.missing, error: current.error, loading, reload: () => load() };
}
