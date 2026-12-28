import { Button, Host, Image, Menu } from '@expo/ui/swift-ui';
import { accessibilityLabel, frame } from '@expo/ui/swift-ui/modifiers';

import { useT } from '@/i18n';
import { useAppTheme } from '@/theme';
import type { MenuAction } from './MoreMenu';

/** Menu „⋯” do nagłówka ekranu. Szkło wokół przycisku dodaje nagłówek iOS 26+. */
export function MoreMenu({ actions }: { actions: MenuAction[] }) {
  const t = useT();
  const { scheme, colors } = useAppTheme();
  return (
    <Host matchContents colorScheme={scheme}>
      <Menu
        label={<Image systemName="ellipsis" size={18} color={colors.primary} modifiers={[frame({ width: 36, height: 36 })]} />}
        modifiers={[accessibilityLabel(t('common.moreOptions'))]}
      >
        {actions.map((action) => (
          <Button key={action.label} label={action.label} onPress={action.onPress} />
        ))}
      </Menu>
    </Host>
  );
}
