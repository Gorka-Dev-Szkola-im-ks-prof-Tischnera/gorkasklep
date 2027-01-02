import { useEffect, useRef, useState } from 'react';

import { type CaptchaAction, setInlineCaptcha } from '@/api/captcha';

/**
 * Turnstile w formularzu zamiast w oknie. Widget ładuje się od razu, a jego token czeka na `withCaptcha()`.
 * Każdy token działa raz, więc kolejna próba (albo inna akcja) ładuje widget od nowa.
 */
export function useInlineCaptcha(initialAction: CaptchaAction) {
  const [widget, setWidget] = useState({ action: initialAction, id: 0 });
  const [available, setAvailable] = useState(true);
  const loaded = useRef(initialAction);
  const token = useRef<string | null>(null);
  const spent = useRef(false);
  const waiting = useRef<((token: string | null) => void) | null>(null);

  useEffect(() => {
    const unregister = setInlineCaptcha((action) => new Promise((resolve) => {
      waiting.current?.(null);
      waiting.current = null;
      setAvailable(true);
      if (token.current && loaded.current === action) {
        resolve(token.current);
        token.current = null;
        spent.current = true;
        return;
      }
      waiting.current = resolve;
      if (spent.current || loaded.current !== action) {
        loaded.current = action;
        token.current = null;
        spent.current = false;
        setWidget((previous) => ({ action, id: previous.id + 1 }));
      }
    }));
    return () => {
      unregister();
      waiting.current?.(null);
      waiting.current = null;
    };
  }, []);

  const onToken = (value: string) => {
    if (waiting.current) {
      waiting.current(value);
      waiting.current = null;
      spent.current = true;
    } else {
      token.current = value;
      spent.current = false;
    }
  };

  return { ...widget, available, onToken, onUnavailable: () => setAvailable(false) };
}
