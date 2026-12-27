import { Section } from '@expo/ui/swift-ui';
import { useLocalSearchParams } from 'expo-router';

import { REPORT_DESCRIPTION_MAX, REPORT_REASONS } from '@/api/moderation';
import { FormActions, FormButton, FormScreen, FormTextField, NavigationRow, Note } from '@/components/swiftui';
import { REPORT_INTRO, useReportForm, type ReportParams } from '@/hooks/useReportForm';

/** Zgłoszenie osoby, ogłoszenia albo rozmowy; parametry opisuje report.tsx. */
export default function ReportScreen() {
  const params = useLocalSearchParams<ReportParams>();
  const { reason, selectReason, description, setDescription, needsDescription, error, sending, submit } =
    useReportForm(params);

  return (
    <FormScreen>
      <Section
        title={REPORT_INTRO[params.type]}
        footer={
          params.type === 'conversation' && (
            <Note>Administracja zobaczy wiadomości z tej rozmowy wysłane do tej pory.</Note>
          )
        }
      >
        {REPORT_REASONS.map((option) => (
          <NavigationRow
            key={option.value}
            title={option.label}
            selected={option.value === reason}
            enabled={!sending}
            onPress={() => selectReason(option.value)}
          />
        ))}
      </Section>
      <Section title={needsDescription ? 'Opis' : 'Opis (opcjonalnie)'}>
        <FormTextField
          multiline
          label="Opisz, co się stało"
          maxLength={REPORT_DESCRIPTION_MAX}
          enabled={!sending}
          hint={`${description.length}/${REPORT_DESCRIPTION_MAX}`}
          onChange={setDescription}
        />
      </Section>
      <FormActions error={error}>
        <FormButton
          label={sending ? 'Wysyłanie…' : 'Wyślij zgłoszenie'}
          busy={sending}
          enabled={!sending}
          onPress={() => void submit()}
        />
      </FormActions>
    </FormScreen>
  );
}
