import { Section } from '@expo/ui/swift-ui';
import { useLocalSearchParams } from 'expo-router';

import { REPORT_DESCRIPTION_MAX, REPORT_REASONS } from '@/api/moderation';
import { FormActions, FormButton, FormScreen, FormTextField, NavigationRow, Note } from '@/components/swiftui';
import { REPORT_INTRO, useReportForm, type ReportParams } from '@/hooks/useReportForm';
import { useT } from '@/i18n';

/** Zgłoszenie osoby, ogłoszenia albo rozmowy; parametry opisuje report.tsx. */
export default function ReportScreen() {
  const t = useT();
  const params = useLocalSearchParams<ReportParams>();
  const { reason, selectReason, description, setDescription, needsDescription, error, sending, submit } =
    useReportForm(params);

  return (
    <FormScreen>
      <Section
        title={t(REPORT_INTRO[params.type])}
        footer={
          params.type === 'conversation' && (
            <Note>{t('report.adminsSee')}</Note>
          )
        }
      >
        {REPORT_REASONS.map((option) => (
          <NavigationRow
            key={option.value}
            title={t(option.labelKey)}
            selected={option.value === reason}
            enabled={!sending}
            onPress={() => selectReason(option.value)}
          />
        ))}
      </Section>
      <Section title={needsDescription ? t('listing.description') : t('listing.descriptionOptional')}>
        <FormTextField
          multiline
          label={t('report.whatHappened')}
          maxLength={REPORT_DESCRIPTION_MAX}
          enabled={!sending}
          hint={`${description.length}/${REPORT_DESCRIPTION_MAX}`}
          onChange={setDescription}
        />
      </Section>
      <FormActions error={error}>
        <FormButton
          label={sending ? t('common.sending') : t('report.send')}
          busy={sending}
          enabled={!sending}
          onPress={() => void submit()}
        />
      </FormActions>
    </FormScreen>
  );
}
