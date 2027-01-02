import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { getCaptchaRequest } from '@/api/captcha';
import { clearSession, getErrorMessage } from '@/api/client';
import { registerAccount, sendRegisterCode, sendResetCode } from '@/api/emailCode';
import { CaptchaModal } from '@/components/CaptchaModal';
import { InlineCaptcha } from '@/components/InlineCaptcha';
import { type FakeRequest, type Reply, startFakeServer } from '@/test/android/fakeServer';

const EMAIL = 'ola@example.com';
const PAGE = 'http://backend.test/api/auth/captcha?action=register&theme=light&language=pl';

let requests: FakeRequest[];
let withToken: Reply;

const token = (request: FakeRequest) => request.headers.get('captcha-token') ?? null;
const shows = (text: string) => screen.queryByText(text) !== null;
const webView = () => screen.getByTestId('webview');
// Android podaje przy wiadomości samą domenę, bez ścieżki.
const say = (message: object, url = 'http://backend.test') =>
  fireEvent(webView(), 'message', { nativeEvent: { url, data: JSON.stringify(message) } });

/** Uruchamia zapytanie i czeka na okno; `result` to `ok` albo tekst błędu. */
async function open(send: () => Promise<void> = () => registerAccount(EMAIL, 'dobre-haslo')) {
  let result!: Promise<string>;
  await render(<CaptchaModal />);
  await act(async () => {
    result = send().then(() => 'ok', (error) => getErrorMessage(error, 'błąd'));
  });
  return { result };
}

beforeEach(async () => {
  await clearSession();
  withToken = { status: 200, data: {} };
  requests = startFakeServer((request) =>
    token(request)
      ? withToken
      : { status: 403, data: { detail: { code: 'CAPTCHA_REQUIRED', message: 'Zaktualizuj aplikację.' } } });
});

test.each([
  ['register', '/api/auth/register', () => registerAccount(EMAIL, 'dobre-haslo')],
  ['register_code', '/api/auth/register/new-otp', () => sendRegisterCode(EMAIL)],
  ['reset_password', '/api/auth/reset-password', () => sendResetCode(EMAIL)],
])('%s: po sprawdzeniu powtarza zapytanie z tokenem', async (action, path, send) => {
  const { result } = await open(send);
  expect(webView().props.source.uri).toBe(PAGE.replace('=register&', `=${action}&`));

  await say({ type: 'token', token: 'abc' });
  expect(await result).toBe('ok');
  expect(requests.map((request) => [request.path, token(request)])).toEqual([[path, null], [path, 'abc']]);
  expect(requests[1].body).toEqual(requests[0].body);
  expect(screen.queryByTestId('webview')).toBeNull();
});

test('bez ochrony na serwerze okno się nie pokazuje', async () => {
  requests = startFakeServer(() => ({ status: 200, data: {} }));
  const { result } = await open();
  expect(await result).toBe('ok');
  expect(requests).toHaveLength(1);
});

test('rezygnacja niczego nie wysyła', async () => {
  const { result } = await open();
  await fireEvent.press(screen.getByText('Anuluj'));
  expect(await result).toBe('Potwierdź, że nie jesteś botem, aby kontynuować.');
  expect(requests).toHaveLength(1);
  expect(getCaptchaRequest()).toBeNull();
});

test('nieudane sprawdzenie można powtórzyć', async () => {
  const { result } = await open();
  await say({ type: 'error', code: '300010' });
  expect(screen.queryByTestId('webview')).toBeNull();
  await fireEvent.press(screen.getByText('Spróbuj ponownie'));
  await say({ type: 'token', token: 'drugi' });
  expect(await result).toBe('ok');
  expect(token(requests[1])).toBe('drugi');
});

test('odrzucony token pokazuje błąd zamiast kolejnego okna', async () => {
  withToken = { status: 403, data: { detail: { code: 'CAPTCHA_FAILED', message: 'Nie udało się.' } } };
  const { result } = await open();
  await say({ type: 'token', token: 'zły' });
  expect(await result).toBe('Nie udało się.');
  expect(requests).toHaveLength(2);
  expect(getCaptchaRequest()).toBeNull();
});

test('token z obcej strony jest pomijany', async () => {
  const { result } = await open();
  await say({ type: 'token', token: 'obcy' }, 'https://example.com/');
  await say({ type: 'token', token: 'obcy' }, 'http://backend.test.example.com');
  expect(requests).toHaveLength(1);
  await say({ type: 'token', token: 'dobry' });
  await result;
  expect(token(requests[1])).toBe('dobry');
});

test('pełny adres strony (iOS) też jest przyjmowany', async () => {
  const { result } = await open();
  await say({ type: 'token', token: 'abc' }, PAGE);
  expect(await result).toBe('ok');
});

describe('Turnstile w formularzu', () => {
  const send = async (request = () => registerAccount(EMAIL, 'dobre-haslo')) => {
    let result!: Promise<string>;
    await act(async () => {
      result = request().then(() => 'ok', (error) => getErrorMessage(error, 'błąd'));
    });
    return { result };
  };
  const show = () => render(<><InlineCaptcha action="register" /><CaptchaModal /></>);

  test('zaznaczony wcześniej wysyła formularz bez okna', async () => {
    await show();
    await say({ type: 'token', token: 'abc' });
    expect(requests).toHaveLength(0);

    const { result } = await send();
    expect(await result).toBe('ok');
    expect(token(requests[1])).toBe('abc');
    expect(getCaptchaRequest()).toBeNull();
  });

  test('niezaznaczony wstrzymuje wysyłanie do czasu sprawdzenia', async () => {
    await show();
    const { result } = await send();
    expect(requests).toHaveLength(1);
    expect(shows('Potwierdź, że nie jesteś botem')).toBe(false);
    await say({ type: 'token', token: 'abc' });
    expect(await result).toBe('ok');
  });

  test('zużyty token nie jest wysyłany drugi raz', async () => {
    await show();
    await say({ type: 'token', token: 'pierwszy' });
    await (await send()).result;
    const { result } = await send();
    await say({ type: 'token', token: 'drugi' });
    expect(await result).toBe('ok');
    expect(requests.map(token)).toEqual([null, 'pierwszy', null, 'drugi']);
  });

  test('nowy kod z tego samego ekranu prosi o token dla swojej akcji', async () => {
    await show();
    await say({ type: 'token', token: 'do rejestracji' });
    const { result } = await send(() => sendRegisterCode(EMAIL));
    expect(webView().props.source.uri).toContain('action=register_code&');
    await say({ type: 'token', token: 'do kodu' });
    expect(await result).toBe('ok');
    expect(token(requests[1])).toBe('do kodu');
  });

  test('znika, gdy serwer nie ma włączonej ochrony', async () => {
    await show();
    await fireEvent(webView(), 'httpError', { nativeEvent: { statusCode: 404 } });
    expect(screen.queryByTestId('webview')).toBeNull();
  });

  test('wyjście z ekranu kończy czekanie', async () => {
    const view = await show();
    const { result } = await send();
    await view.unmount();
    expect(await result).toBe('Potwierdź, że nie jesteś botem, aby kontynuować.');
  });
});
