import {
  Box,
  Column,
  Host,
  Text,
} from '@expo/ui/jetpack-compose';
import {
  fillMaxSize,
  fillMaxWidth,
  paddingAll,
  weight,
} from '@expo/ui/jetpack-compose/modifiers';
import { layout, spacing, typography, useAppTheme } from '../theme';
import NavigatorBar from './NavigatorBar';

export default function App() {
  const { scheme, colors } = useAppTheme();

  return (
    <Host
      colorScheme={scheme}
      colorOverrides={colors}
      style={[
        layout.screen,
        { flex: 1, backgroundColor: colors.background },
      ]}
    >
      <Column modifiers={[fillMaxSize()]}>
        <Box
          contentAlignment="center"
          modifiers={[
            weight(1),
            fillMaxWidth(),
            paddingAll(spacing.large),
          ]}
        >
          <Text color={colors.onBackground} style={typography.body}>
            Hello World
          </Text>
        </Box>

        <NavigatorBar />
      </Column>
    </Host>
  );
}