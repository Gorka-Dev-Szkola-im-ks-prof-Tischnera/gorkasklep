import { Box, Host, Text } from '@expo/ui/jetpack-compose';
import { fillMaxSize, paddingAll } from '@expo/ui/jetpack-compose/modifiers';
import { useAccountCheckOnFocus } from '@/hooks/useAccountCheck';
import { layout, spacing, typography, useAppTheme } from '@/theme';

export default function Search() {
  const { scheme, colors } = useAppTheme();
  useAccountCheckOnFocus();

  return (
    <Host colorScheme={scheme} style={layout.screen}>
      <Box contentAlignment="center" modifiers={[fillMaxSize(), paddingAll(spacing.large)]}>
        <Text color={colors.onSurfaceVariant} style={typography.body}>
          Wyszukiwanie ogłoszeń wkrótce
        </Text>
      </Box>
    </Host>
  );
}
