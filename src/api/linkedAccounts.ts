import { api } from './client';

export type LinkedProvider = 'google' | 'gorkaapi';

export type LinkedAccount = {
  provider: LinkedProvider;
  /** O podpięciu decyduje tylko to pole: `email` może być `null` mimo podpięcia. */
  is_linked: boolean;
  can_unlink: boolean;
  /** Adres u dostawcy, może być inny niż adres konta. */
  email: string | null;
  /** UTC bez strefy; pokazuj przez `formatServerDate()`. */
  linked_at: string | null;
};

/** Lista zawsze zawiera oba konta, także niepodpięte. */
export async function fetchLinkedAccounts(): Promise<LinkedAccount[]> {
  const { data } = await api.get<{ accounts: LinkedAccount[] }>('/api/auth/linked-accounts');
  return data.accounts;
}

export async function linkGoogle(idToken: string): Promise<void> {
  await api.post('/api/auth/google/link', { id_token: idToken });
}

/** Backend wylogowuje przy tym pozostałe urządzenia; bieżąca sesja zostaje. */
export async function unlinkGoogle(): Promise<void> {
  await api.delete('/api/auth/google/link');
}
