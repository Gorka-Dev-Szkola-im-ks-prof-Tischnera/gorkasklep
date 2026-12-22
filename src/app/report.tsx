import {
  Button,
  Column,
  Host,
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
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { parseAccountBlock } from '@/api/accountBlock';
import {
  getReportErrorMessage,
  REPORT_DESCRIPTION_MAX,
  REPORT_REASONS,
  sendReport,
  type ReportReason,
  type ReportTarget,
} from '@/api/moderation';
import { displayName } from '@/components/listing/listingFormat';
import { layout, spacing, typography, useAppTheme } from '@/theme';
import { confirmBlock } from '@/utils/confirmBlock';

const INTRO: Record<ReportTarget, string> = {
  user: 'Dlaczego zgłaszasz tę osobę?',
  listing: 'Dlaczego zgłaszasz to ogłoszenie?',
  conversation: 'Dlaczego zgłaszasz tę rozmowę?',
};

/**
 * Zgłoszenie osoby, ogłoszenia albo rozmowy. `userId` i `username` podaje się, gdy po zgłoszeniu
 * można zaproponować blokadę (osoba jeszcze niezablokowana).
 */
export default function ReportScreen() {
  const { type, id, userId, username } = useLocalSearchParams<{
    type: ReportTarget;
    id: string;
    userId?: string;
    username?: string;
  }>();
  const { scheme, colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [description, setDescription] = useState('');
  const text = useNativeState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const lock = useRef(false);
  const needsDescription = reason === 'other';

  const submit = async () => {
    if (lock.current) return;
    if (!reason) {
      setError('Wybierz powód zgłoszenia.');
      return;
    }
    if (needsDescription && !description.trim()) {
      setError('Opisz powód zgłoszenia.');
      return;
    }
    lock.current = true;
    setSending(true);
    setError(null);
    try {
      const message = await sendReport({ type, id }, reason, description);
      Toast.show({ type: 'success', text1: 'Zgłoszenie wysłane', text2: message });
      if (router.canGoBack()) router.back();
      else router.replace('/');
      if (userId) {
        confirmBlock({
          userId,
          name: displayName(username),
          title: `Zablokować też: ${displayName(username)}?`,
          cancelLabel: 'Nie teraz',
        });
      }
    } catch (err) {
      if (!parseAccountBlock(err)) setError(getReportErrorMessage(err));
    } finally {
      lock.current = false;
      setSending(false);
    }
  };

  return (
    <View style={[layout.screen, { backgroundColor: colors.background, paddingBottom: insets.bottom }]}>
      <KeyboardAvoidingView style={layout.screen} behavior="height">
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={layout.screenContent}>
          <Host colorScheme={scheme} matchContents={{ vertical: true }} style={layout.fullWidth}>
            <Column verticalArrangement={{ spacedBy: spacing.medium }} modifiers={[fillMaxWidth()]}>
              <Text color={colors.onBackground} style={typography.body}>{INTRO[type]}</Text>
              {type === 'conversation' && (
                <Text color={colors.onSurfaceVariant}>
                  Administracja zobaczy wiadomości z tej rozmowy wysłane do tej pory.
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
                        () => {
                          setReason(option.value);
                          setError(null);
                        },
                        'radioButton',
                      ),
                    ]}
                  >
                    <RadioButton selected={option.value === reason} />
                    <Text color={colors.onBackground} style={typography.body} modifiers={[padding(12, 0, 0, 0)]}>
                      {option.label}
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
                  <Text>{needsDescription ? 'Opis' : 'Opis (opcjonalnie)'}</Text>
                </OutlinedTextField.Label>
                <OutlinedTextField.SupportingText>
                  <Text color={colors.onSurfaceVariant}>{`${description.length}/${REPORT_DESCRIPTION_MAX}`}</Text>
                </OutlinedTextField.SupportingText>
              </OutlinedTextField>

              {error && <Text color={colors.error}>{error}</Text>}
              {sending && <LinearProgressIndicator modifiers={[fillMaxWidth()]} />}
              <Button enabled={!sending} modifiers={[fillMaxWidth()]} onClick={() => void submit()}>
                <Text>{sending ? 'Wysyłanie…' : 'Wyślij zgłoszenie'}</Text>
              </Button>
            </Column>
          </Host>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
