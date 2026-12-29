import {
  Button,
  Column,
  LinearProgressIndicator,
  OutlinedTextField,
  RadioButton,
  Row,
  Text,
  useNativeState,
} from '@expo/ui/jetpack-compose';
import {
  fillMaxWidth,
  height,
  padding,
  selectable,
  selectableGroup,
} from '@expo/ui/jetpack-compose/modifiers';
import { useLocalSearchParams } from 'expo-router';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Host } from '@/components/ComposeHost';
import { REPORT_DESCRIPTION_MAX, REPORT_REASONS } from '@/api/moderation';
import { REPORT_INTRO, useReportForm, type ReportParams } from '@/hooks/useReportForm';
import { useT } from '@/i18n';
import { layout, spacing, typography, useAppTheme } from '@/theme';

/**
 * Zgłoszenie osoby, ogłoszenia albo rozmowy. `userId` i `username` podaje się, gdy po zgłoszeniu
 * można zaproponować blokadę (osoba jeszcze niezablokowana).
 */
export default function ReportScreen() {
  const t = useT();
  const { type, id, userId, username } = useLocalSearchParams<ReportParams>();
  const { scheme, colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const text = useNativeState('');
  const { reason, selectReason, description, setDescription, needsDescription, error, sending, submit } =
    useReportForm({ type, id, userId, username });

  return (
    <View style={[layout.screen, { backgroundColor: colors.background, paddingBottom: insets.bottom }]}>
      <KeyboardAvoidingView style={layout.screen} behavior="height">
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={layout.screenContent}>
          <Host colorScheme={scheme} matchContents={{ vertical: true }} style={layout.fullWidth}>
            <Column verticalArrangement={{ spacedBy: spacing.medium }} modifiers={[fillMaxWidth()]}>
              <Text color={colors.onBackground} style={typography.body}>{t(REPORT_INTRO[type])}</Text>
              {type === 'conversation' && (
                <Text color={colors.onSurfaceVariant}>
                  {t('report.adminsSee')}
                </Text>
              )}

              <Column modifiers={[fillMaxWidth(), selectableGroup()]}>
                {REPORT_REASONS.map((option) => (
                  <Row
                    key={option.value}
                    verticalAlignment="center"
                    modifiers={[
                      fillMaxWidth(),
                      height(48),
                      selectable(
                        option.value === reason,
                        () => selectReason(option.value),
                        'radioButton',
                      ),
                    ]}
                  >
                    <RadioButton selected={option.value === reason} />
                    <Text color={colors.onBackground} style={typography.body} modifiers={[padding(12, 0, 0, 0)]}>
                      {t(option.labelKey)}
                    </Text>
                  </Row>
                ))}
              </Column>

              <OutlinedTextField
                value={text}
                enabled={!sending}
                minLines={3}
                maxLines={8}
                maxLength={REPORT_DESCRIPTION_MAX}
                modifiers={[fillMaxWidth()]}
                keyboardOptions={{ capitalization: 'sentences' }}
                onValueChange={setDescription}
              >
                <OutlinedTextField.Label>
                  <Text>{needsDescription ? t('listing.description') : t('listing.descriptionOptional')}</Text>
                </OutlinedTextField.Label>
                <OutlinedTextField.SupportingText>
                  <Text color={colors.onSurfaceVariant}>{`${description.length}/${REPORT_DESCRIPTION_MAX}`}</Text>
                </OutlinedTextField.SupportingText>
              </OutlinedTextField>

              {error && <Text color={colors.error}>{error}</Text>}
              {sending && <LinearProgressIndicator modifiers={[fillMaxWidth()]} />}
              <Button enabled={!sending} modifiers={[fillMaxWidth()]} onClick={() => void submit()}>
                <Text>{sending ? t('common.sending') : t('report.send')}</Text>
              </Button>
            </Column>
          </Host>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
