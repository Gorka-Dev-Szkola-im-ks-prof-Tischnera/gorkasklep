import type { ComponentProps } from 'react';

import type { PasswordField as AndroidPasswordField } from './PasswordField';
import { FormTextField } from './swiftui';

/** Pole hasła z podglądem i autouzupełnianiem. Renderuj wewnątrz `Form`. */
export function PasswordField({
  label, value, onChange, onBlur, autofill, error, enabled, onDone,
}: ComponentProps<typeof AndroidPasswordField>) {
  return (
    <FormTextField
      secure
      label={label}
      text={value}
      contentType={autofill === 'new-password' ? 'newPassword' : 'password'}
      error={error}
      enabled={enabled}
      onChange={onChange}
      onBlur={onBlur}
      onDone={onDone}
    />
  );
}
