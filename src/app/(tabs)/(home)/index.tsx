import { Box, Host, Text } from '@expo/ui/jetpack-compose';
import { fillMaxSize, paddingAll } from '@expo/ui/jetpack-compose/modifiers';
import { useAccountCheckOnFocus } from '@/hooks/useAccountCheck';
import { layout, spacing, typography, useAppTheme } from '@/theme';

export default function Home() {
  const { scheme, colors } = useAppTheme();
  useAccountCheckOnFocus();

  return (
    <Host colorScheme={scheme} style={layout.screen}>
      <Box contentAlignment="center" modifiers={[fillMaxSize(), paddingAll(spacing.large)]}>
        <Text color={colors.onBackground} style={typography.body}>
          Hello World
        </Text>
      </Box>
    </Host>
  );
}
