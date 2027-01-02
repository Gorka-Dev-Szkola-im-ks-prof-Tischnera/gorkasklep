import { translate } from '@/i18n';

import { getErrorDetail } from './accountBlock';
import { API_URL } from './client';

/** Do czego jest token; backend odrzuca token wydany dla innej akcji (`auth/captcha.py`). */
export type CaptchaAction = 'register' | 'register_code' | 'reset_password';

type CaptchaHeaders = { 'captcha-token'?: string };

/**
 * Wysyła zapytanie, a gdy serwer chce potwierdzenia, że to nie bot, pokazuje Turnstile (`InlineCaptcha` z formularza
 * albo okno `CaptchaModal`) i wysyła je jeszcze raz z tokenem. O tym, czy ochrona działa, decyduje więc tylko konfiguracja backendu.
 */
export async function withCaptcha<T>(action: CaptchaAction, send: (headers: CaptchaHeaders) => Promise<T>): Promise<T> {
  try {
    return await send({});
  } catch (error) {
    if (getErrorDetail(error)?.code !== 'CAPTCHA_REQUIRED') throw error;
  }
  const token = await requestToken(action);
  if (!token) throw new Error(translate('captcha.cancelled'));
  return send({ 'captcha-token': token });
}

// ---- Otwarte okno (obserwowane przez src/components/CaptchaModal.tsx) ----

export type CaptchaRequest = {
  action: CaptchaAction;
  /** Zamyka okno; `null` = użytkownik zrezygnował. */
  finish: (token: string | null) => void;
};

let current: CaptchaRequest | null = null;
const listeners = new Set<() => void>();

export const getCaptchaRequest = () => current;

export function subscribeCaptcha(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function setCurrent(request: CaptchaRequest | null) {
  current = request;
  listeners.forEach((listener) => listener());
}

type InlineCaptcha = (action: CaptchaAction) => Promise<string | null>;
let inline: InlineCaptcha | null = null;

/** Turnstile w formularzu na ekranie: dopóki tam jest, zastępuje okno (`useInlineCaptcha`). */
export function setInlineCaptcha(ask: InlineCaptcha): () => void {
  inline = ask;
  return () => {
    if (inline === ask) inline = null;
  };
}

function requestToken(action: CaptchaAction): Promise<string | null> {
  if (inline) return inline(action);
  // Okno jest jedno: nowa prośba zastępuje poprzednią.
  current?.finish(null);
  return new Promise((resolve) => {
    const request: CaptchaRequest = {
      action,
      finish: (token) => {
        if (current === request) setCurrent(null);
        resolve(token);
      },
    };
    setCurrent(request);
  });
}

// ---- Strona z Turnstile (serwuje ją backend, bo widget działa tylko na domenie z panelu Cloudflare) ----

export function captchaUrl(action: CaptchaAction, theme: 'light' | 'dark', language: string): string {
  return `${API_URL}/api/auth/captcha?action=${action}&theme=${theme}&language=${language}`;
}

export const isCaptchaPage = (url: string) => url.startsWith(`${API_URL}/api/auth/captcha?`);

const ORIGIN = /^https?:\/\/[^/]+/.exec(API_URL)?.[0];

/** Czy wiadomość wysłała nasza strona. Android podaje samą domenę (`https://host`), a iOS cały adres. */
export const isFromCaptchaPage = (url: string) => !!ORIGIN && (url === ORIGIN || url.startsWith(`${ORIGIN}/`));

/** Wiadomość ze strony: token albo `null`, gdy sprawdzenie się nie udało. */
export function parseCaptchaMessage(data: string): string | null {
  try {
    const message: unknown = JSON.parse(data);
    if (!message || typeof message !== 'object') return null;
    const { type, token } = message as { type?: unknown; token?: unknown };
    return type === 'token' && typeof token === 'string' && token ? token : null;
  } catch {
    return null;
  }
}
