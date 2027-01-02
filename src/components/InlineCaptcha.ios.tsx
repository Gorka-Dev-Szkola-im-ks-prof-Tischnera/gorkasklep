import { RNHostView, Section } from '@expo/ui/swift-ui';
import { View } from 'react-native';

import type { CaptchaAction } from '@/api/captcha';
import { useInlineCaptcha } from '@/hooks/useInlineCaptcha';

import { CaptchaWidget } from './CaptchaWidget';

/** Turnstile w formularzu. Na Androidzie renderuj poza `Host`, na iOS wewnątrz `FormScreen`. */
export function InlineCaptcha({ action }: { action: CaptchaAction }) {
  const captcha = useInlineCaptcha(action);
  if (!captcha.available) return null;
  return (
    <Section>
      <RNHostView matchContents>
        <View style={{ width: 300 }}>
          <CaptchaWidget
            key={captcha.id}
            action={captcha.action}
            onToken={captcha.onToken}
            onUnavailable={captcha.onUnavailable}
          />
        </View>
      </RNHostView>
    </Section>
  );
}
