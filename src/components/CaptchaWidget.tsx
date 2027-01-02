import { useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { type CaptchaAction, captchaUrl, isCaptchaPage, isFromCaptchaPage, parseCaptchaMessage } from '@/api/captcha';
import { useT } from '@/i18n';
import { spacing, useAppTheme } from '@/theme';

import { ActionButton } from './ActionButton';

type Props = {
  action: CaptchaAction;
  /** Może przyjść kilka razy: gdy token wygaśnie, Turnstile sam daje nowy. */
  onToken: (token: string) => void;
  /** Serwer nie ma strony z Turnstile (404), czyli ochrona jest wyłączona. */
  onUnavailable?: () => void;
};

/** Turnstile w WebView, a po błędzie komunikat z przyciskiem ponowienia. */
export function CaptchaWidget({ action, onToken, onUnavailable }: Props) {
  const t = useT();
  const { scheme, colors } = useAppTheme();
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  if (failed) {
    const retry = () => {
      setFailed(false);
      setLoading(true);
    };
    return (
      <View style={styles.failed}>
        <Text accessibilityLiveRegion="polite" style={[styles.text, { color: colors.error }]}>
          {t('captcha.failed')}
        </Text>
        <ActionButton variant="text" label={t('common.retry')} onPress={retry} />
      </View>
    );
  }

  return (
    <View style={styles.widget}>
      <WebView
        source={{ uri: captchaUrl(action, scheme, t.language) }}
        style={styles.web}
        scrollEnabled={false}
        javaScriptEnabled
        domStorageEnabled
        setSupportMultipleWindows={false}
        originWhitelist={['http://*', 'https://*', 'about:*']}
        onShouldStartLoadWithRequest={({ url, isTopFrame }) => {
          // Ramki należą do widgetu (na Androidzie to zdarzenie dotyczy tylko głównej strony).
          if (isTopFrame === false || isCaptchaPage(url) || url.startsWith('about:')) return true;
          // Linki z widgetu, np. do polityki prywatności Cloudflare.
          if (url.startsWith('https://')) void Linking.openURL(url).catch(() => undefined);
          return false;
        }}
        onLoadEnd={() => setLoading(false)}
        onError={() => setFailed(true)}
        onHttpError={({ nativeEvent }) => {
          if (nativeEvent.statusCode === 404 && onUnavailable) onUnavailable();
          else setFailed(true);
        }}
        onMessage={({ nativeEvent }) => {
          if (!isFromCaptchaPage(nativeEvent.url)) return;
          const token = parseCaptchaMessage(nativeEvent.data);
          if (token) onToken(token);
          else setFailed(true);
        }}
      />
      {loading && <ActivityIndicator color={colors.primary} style={StyleSheet.absoluteFill} />}
    </View>
  );
}

const styles = StyleSheet.create({
  // Widget ma 300×65.
  widget: { height: 80 },
  web: { flex: 1, backgroundColor: 'transparent' },
  failed: { alignItems: 'flex-start', gap: spacing.small },
  text: { fontSize: 16 },
});
