import * as Linking from 'expo-linking';
import Toast from 'react-native-toast-message';

import { translate } from '@/i18n';

export const DISCORD_URL = 'https://discord.gg/Je7fwYZKgt';
export const REPO_URL = 'https://github.com/Gorka-Dev-Szkola-im-ks-prof-Tischnera/gorkasklep';
// Tymczasowo w Claude Artifacts, do czasu własnej domeny. Źródła stron są w `legal/`.
export const TERMS_URL = 'https://claude.ai/artifact/MwZXDJmSku6GwYjqNheRzZ';
export const PRIVACY_URL = 'https://claude.ai/artifact/37oGzAm9b2S6Zz5fdfg9pr';

/** Otwiera link poza aplikacją: w aplikacji, która go obsługuje (np. Discord), albo w przeglądarce. */
export async function openExternalLink(url: string): Promise<void> {
  try {
    await Linking.openURL(url);
  } catch {
    Toast.show({ type: 'error', text1: translate('common.linkFailed'), text2: url });
  }
}
