import { useState } from 'react';

/** Zgoda na regulamin: `check()` przed wysłaniem formularza mówi, czy jest, a bez niej pokazuje błąd. */
export function useLegalConsent() {
  const [accepted, setAccepted] = useState(false);
  const [missing, setMissing] = useState(false);
  const set = (value: boolean) => {
    setAccepted(value);
    setMissing(false);
  };
  return {
    accepted,
    missing,
    toggle: () => set(!accepted),
    reset: () => set(false),
    check: () => {
      if (!accepted) setMissing(true);
      return accepted;
    },
  };
}

export type LegalConsent = ReturnType<typeof useLegalConsent>;
