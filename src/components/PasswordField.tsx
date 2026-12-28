import Visibility from '@expo/material-symbols/visibility.xml';
import VisibilityOff from '@expo/material-symbols/visibility_off.xml';
import { Icon, IconButton, OutlinedTextField, Text, type ObservableState } from '@expo/ui/jetpack-compose';
import { fillMaxWidth, semantics } from '@expo/ui/jetpack-compose/modifiers';
import { useRef, useState } from 'react';

import { useT } from '@/i18n';
import { useAppTheme } from '@/theme';

type Props = {
  label: string;
  value: ObservableState<string>;
  onChange: (value: string) => void;
  onBlur: () => void;
  /** Podpowiedź dla menedżera haseł. */
  autofill: 'current-password' | 'new-password';
  error?: string;
  enabled?: boolean;
  /** Ustawione tylko dla ostatniego pola: „Gotowe” na klawiaturze wysyła formularz. */
  onDone?: () => void;
};

/** Pole hasła z podglądem i autouzupełnianiem. Renderuj wewnątrz `Host`. */
export function PasswordField({ label, value, onChange, onBlur, autofill, error, enabled = true, onDone }: Props) {
  const t = useT();
  const { colors } = useAppTheme();
  const [visible, setVisible] = useState(false);
  // Compose zgłasza brak fokusu już przy montowaniu; to jeszcze nie jest opuszczenie pola.
  const hadFocus = useRef(false);

  return (
    <OutlinedTextField
      singleLine
      value={value}
      enabled={enabled}
      isError={!!error}
      visualTransformation={visible ? 'none' : 'password'}
      modifiers={[fillMaxWidth(), semantics({ contentType: autofill })]}
      keyboardOptions={{
        keyboardType: 'password',
        capitalization: 'none',
        autoCorrectEnabled: false,
        imeAction: onDone ? 'done' : 'next',
      }}
      keyboardActions={onDone ? { onDone } : undefined}
      onValueChange={onChange}
      onFocusChanged={(focused) => {
        if (!focused && hadFocus.current) onBlur();
        hadFocus.current = focused;
      }}
    >
      <OutlinedTextField.Label><Text>{label}</Text></OutlinedTextField.Label>
      <OutlinedTextField.TrailingIcon>
        <IconButton onClick={() => setVisible(!visible)}>
          <Icon
            source={visible ? VisibilityOff : Visibility}
            size={24}
            tint={colors.onSurfaceVariant}
            contentDescription={visible ? t('password.hide') : t('password.show')}
          />
        </IconButton>
      </OutlinedTextField.TrailingIcon>
      {error && (
        <OutlinedTextField.SupportingText>
          <Text color={colors.error}>{error}</Text>
        </OutlinedTextField.SupportingText>
      )}
    </OutlinedTextField>
  );
}
