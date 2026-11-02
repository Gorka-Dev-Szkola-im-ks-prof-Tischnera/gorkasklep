import { Box, Column, Host, Text } from '@expo/ui/jetpack-compose';
import { typography, useAppTheme } from '../theme';
import NavigatorBar from '../ui/NavigatorBar';

export default function Search() {
  const { colors } = useAppTheme();

  return (
    <Host style={{ flex: 1 }}>
      <Column>
        <Box contentAlignment="center">
          <Text color={colors.onBackground} style={typography.body}>
            Search Page
          </Text>
        </Box>

        <NavigatorBar />
      </Column>
    </Host>
  );
}