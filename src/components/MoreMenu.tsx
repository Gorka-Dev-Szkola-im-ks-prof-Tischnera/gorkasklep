import MoreVert from '@expo/material-symbols/more_vert.xml';
import { DropdownMenu, DropdownMenuItem, Icon, IconButton, Text } from '@expo/ui/jetpack-compose';
import { useState } from 'react';

import { Host } from '@/components/ComposeHost';
import { useT } from '@/i18n';
import { useAppTheme } from '@/theme';

export type MenuAction = { label: string; onPress: () => void };

/** Menu „⋯” do nagłówka ekranu. */
export function MoreMenu({ actions }: { actions: MenuAction[] }) {
  const t = useT();
  const { scheme, colors } = useAppTheme();
  const [open, setOpen] = useState(false);
  return (
    <Host matchContents colorScheme={scheme}>
      <DropdownMenu expanded={open} onDismissRequest={() => setOpen(false)}>
        <DropdownMenu.Trigger>
          <IconButton onClick={() => setOpen(true)}>
            <Icon source={MoreVert} size={24} tint={colors.onBackground} contentDescription={t('common.moreOptions')} />
          </IconButton>
        </DropdownMenu.Trigger>
        <DropdownMenu.Items>
          {actions.map((action) => (
            <DropdownMenuItem
              key={action.label}
              onClick={() => {
                setOpen(false);
                action.onPress();
              }}
            >
              <DropdownMenuItem.Text>
                <Text>{action.label}</Text>
              </DropdownMenuItem.Text>
            </DropdownMenuItem>
          ))}
        </DropdownMenu.Items>
      </DropdownMenu>
    </Host>
  );
}
