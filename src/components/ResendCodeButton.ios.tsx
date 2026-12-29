import type { ComponentProps } from 'react';

import { useResendCode } from '@/hooks/useResendCode';
import type { ResendCodeButton as AndroidResendCodeButton } from './ResendCodeButton';
import { FormButton, Note } from './swiftui';

/** „Wyślij kod ponownie” z odliczaniem. Renderuj wewnątrz `FormActions`. */
export function ResendCodeButton({ onSend }: ComponentProps<typeof AndroidResendCodeButton>) {
  const { send, label, isSending, enabled, note } = useResendCode(onSend);
  return (
    <>
      <FormButton kind="glass" label={label} busy={isSending} enabled={enabled} onPress={() => void send()} />
      {note && <Note>{note}</Note>}
    </>
  );
}
