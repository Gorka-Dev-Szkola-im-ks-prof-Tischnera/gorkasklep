import { useEffect, useSyncExternalStore } from 'react';
import { Keyboard, Modal, StyleSheet, Text, View } from 'react-native';

import { type CaptchaRequest, getCaptchaRequest, subscribeCaptcha } from '@/api/captcha';
import { useT } from '@/i18n';
import { spacing, useAppTheme } from '@/theme';

import { ActionButton } from './ActionButton';
import { CaptchaWidget } from './CaptchaWidget';

/**
 * Okno z Cloudflare Turnstile. Zamontowane raz w root layoucie; otwiera je `withCaptcha()`, gdy na ekranie
 * nie ma `InlineCaptcha`.
 */
export function CaptchaModal() {
  const request = useSyncExternalStore(subscribeCaptcha, getCaptchaRequest);
  if (!request) return null;
  return <CaptchaDialog request={request} />;
}

function CaptchaDialog({ request }: { request: CaptchaRequest }) {
  const t = useT();
  const { colors } = useAppTheme();

  useEffect(() => Keyboard.dismiss(), []);

  const cancel = () => request.finish(null);

  return (
    <Modal transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={cancel}>
      <View style={styles.backdrop}>
        <View accessibilityViewIsModal style={[styles.card, { backgroundColor: colors.surface }]}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.onSurface }]}>
            {t('captcha.title')}
          </Text>
          <View style={styles.widget}>
            <CaptchaWidget action={request.action} onToken={request.finish} />
          </View>
          <View style={styles.actions}>
            <ActionButton variant="text" label={t('common.cancel')} onPress={cancel} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.medium,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  card: { width: '100%', maxWidth: 380, borderRadius: 28, paddingVertical: spacing.large, gap: spacing.medium },
  title: { fontSize: 20, fontWeight: '600', paddingHorizontal: spacing.large },
  // Mniejszy margines niż reszta: widget ma 300 szerokości i węższe miejsce by go ucięło.
  widget: { paddingHorizontal: spacing.small },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.small, paddingHorizontal: spacing.large },
});
