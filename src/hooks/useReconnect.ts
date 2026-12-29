import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { getAuthStatus, getOfflineReason } from '../api/client';
import Startup from './start';

const FIRST_DELAY_MS = 2_000;
const MAX_DELAY_MS = 30_000;
/** W trybie samolotowym próba kończy się od razu, a po dotknięciu przycisku ma być widać, że coś się dzieje. */
const MIN_ATTEMPT_MS = 500;

/**
 * Próbuje przywrócić sesję, dopóki status to `offline`: z rosnącymi przerwami, a bez czekania po powrocie
 * do aplikacji. Udana próba albo odrzucony token zmienia status, a to zdejmuje ekran i kończy próby.
 */
export function startReconnecting(onConnecting: (connecting: boolean) => void) {
  let retry = 0;
  let connecting = false;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const setConnecting = (value: boolean) => {
    connecting = value;
    if (!stopped) onConnecting(value);
  };

  const schedule = () => {
    clearTimeout(timer);
    // W tle nie próbujemy; po powrocie zrobi to `retryNow`.
    if (stopped || getAuthStatus() !== 'offline' || AppState.currentState === 'background') return;
    const delay = Math.min(MAX_DELAY_MS, FIRST_DELAY_MS * 2 ** retry) + Math.random() * 1000;
    retry += 1;
    timer = setTimeout(() => void attempt(), delay);
  };

  const attempt = async () => {
    if (connecting) return;
    clearTimeout(timer);
    setConnecting(true);
    await Promise.all([Startup(), new Promise((resolve) => setTimeout(resolve, MIN_ATTEMPT_MS))]);
    setConnecting(false);
    schedule();
  };

  /** Coś mogło się zmienić (przycisk, powrót do aplikacji), więc nie czekamy i liczymy przerwy od nowa. */
  const retryNow = () => {
    retry = 0;
    void attempt();
  };

  const subscriptions = [
    AppState.addEventListener('change', (next) => {
      if (next === 'active') retryNow();
      else clearTimeout(timer);
    }),
    // Zsunięcie panelu szybkich ustawień, w którym włącza się Wi-Fi, nie zmienia stanu aplikacji (tylko Android).
    AppState.addEventListener('focus', retryNow),
  ];
  // Zapytanie ze startu jeszcze trwa: `Startup()` dołącza do niego, zamiast wysyłać drugie.
  if (getOfflineReason() === 'connecting') void attempt();
  else schedule();

  return {
    retryNow,
    stop() {
      stopped = true;
      clearTimeout(timer);
      subscriptions.forEach((subscription) => subscription.remove());
    },
  };
}

/** Próby połączenia, dopóki ekran jest widoczny (src/components/OfflineScreen.tsx). */
export function useReconnect() {
  const [connecting, setConnecting] = useState(false);
  const reconnecting = useRef<ReturnType<typeof startReconnecting> | null>(null);

  useEffect(() => {
    const current = startReconnecting(setConnecting);
    reconnecting.current = current;
    return current.stop;
  }, []);

  const retry = useCallback(() => reconnecting.current?.retryNow(), []);
  return { connecting, retry };
}
