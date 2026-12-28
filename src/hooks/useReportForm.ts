import { router } from 'expo-router';
import { useRef, useState } from 'react';
import Toast from 'react-native-toast-message';

import { parseAccountBlock } from '@/api/accountBlock';
import { getReportErrorMessage, sendReport, type ReportReason, type ReportTarget } from '@/api/moderation';
import { displayName } from '@/components/listing/listingFormat';
import { useT, type PlainMessageKey } from '@/i18n';
import { confirmBlock } from '@/utils/confirmBlock';

export type ReportParams = { type: ReportTarget; id: string; userId?: string; username?: string };

export const REPORT_INTRO: Record<ReportTarget, PlainMessageKey> = {
  user: 'report.whyUser',
  listing: 'report.whyListing',
  conversation: 'report.whyConversation',
};

/** Stan i wysyłka zgłoszenia, wspólne dla Androida i iOS (src/app/report). */
export function useReportForm({ type, id, userId, username }: ReportParams) {
  const t = useT();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const lock = useRef(false);
  const needsDescription = reason === 'other';

  const submit = async () => {
    if (lock.current) return;
    if (!reason) {
      setError(t('report.reasonRequired'));
      return;
    }
    if (needsDescription && !description.trim()) {
      setError(t('report.descriptionRequired'));
      return;
    }
    lock.current = true;
    setSending(true);
    setError(null);
    try {
      const message = await sendReport({ type, id }, reason, description);
      Toast.show({ type: 'success', text1: t('report.sent'), text2: message });
      if (router.canGoBack()) router.back();
      else router.replace('/');
      if (userId) {
        confirmBlock({
          userId,
          name: displayName(username, t),
          title: t('block.askToo', { name: displayName(username, t) }),
          cancelLabel: t('block.notNow'),
        });
      }
    } catch (err) {
      if (!parseAccountBlock(err)) setError(getReportErrorMessage(err));
    } finally {
      lock.current = false;
      setSending(false);
    }
  };

  const selectReason = (next: ReportReason) => {
    setReason(next);
    setError(null);
  };

  return { reason, selectReason, description, setDescription, needsDescription, error, sending, submit };
}
