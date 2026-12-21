import ArrowDropDown from '@expo/material-symbols/arrow_drop_down.xml';
import {
  DropdownMenuItem,
  ExposedDropdownMenu,
  ExposedDropdownMenuBox,
  Icon,
  OutlinedTextField,
  Text,
  useNativeState,
} from '@expo/ui/jetpack-compose';
import { fillMaxWidth, menuAnchor } from '@expo/ui/jetpack-compose/modifiers';
import { useEffect, useState } from 'react';
import { useAppTheme } from '@/theme';

export type DropdownOption<T> = { value: T; label: string };

type Props<T> = {
  label: string;
  options: DropdownOption<T>[];
  /** Etykieta wybranej pozycji; pusty tekst, gdy nic nie wybrano. */
  selectedLabel: string;
  onSelect: (value: T) => void;
  enabled?: boolean;
  /** Komunikat błędu (czerwony) albo podpowiedź pod polem. */
  error?: string;
  hint?: string;
};

/** Pole wyboru jednej pozycji z listy (Material 3 exposed dropdown). Renderuj wewnątrz `Host`. */
export function DropdownField<T>({ label, options, selectedLabel, onSelect, enabled = true, error, hint }: Props<T>) {
  const { colors } = useAppTheme();
  const [open, setOpen] = useState(false);
  // Pole jest tylko do odczytu; tekst ustawiamy z wybranej pozycji.
  const text = useNativeState(selectedLabel);
  const canOpen = enabled && options.length > 0;

  useEffect(() => {
    text.set(selectedLabel);
  }, [text, selectedLabel]);

  const supporting = error ?? hint;

  return (
    <ExposedDropdownMenuBox
      expanded={open}
      onExpandedChange={(next) => setOpen(canOpen && next)}
      modifiers={[fillMaxWidth()]}
    >
      <OutlinedTextField
        readOnly
        singleLine
        value={text}
        enabled={canOpen}
        isError={!!error}
        modifiers={[menuAnchor('primaryNotEditable'), fillMaxWidth()]}
      >
        <OutlinedTextField.Label><Text>{label}</Text></OutlinedTextField.Label>
        <OutlinedTextField.TrailingIcon>
          <Icon source={ArrowDropDown} size={24} tint={colors.onSurfaceVariant} />
        </OutlinedTextField.TrailingIcon>
        {supporting && (
          <OutlinedTextField.SupportingText>
            <Text color={error ? colors.error : colors.onSurfaceVariant}>{supporting}</Text>
          </OutlinedTextField.SupportingText>
        )}
      </OutlinedTextField>

      <ExposedDropdownMenu expanded={open} onDismissRequest={() => setOpen(false)}>
        {options.map((option, index) => (
          <DropdownMenuItem
            key={`${index}:${option.label}`}
            onClick={() => {
              onSelect(option.value);
              setOpen(false);
            }}
          >
            <DropdownMenuItem.Text><Text>{option.label}</Text></DropdownMenuItem.Text>
          </DropdownMenuItem>
        ))}
      </ExposedDropdownMenu>
    </ExposedDropdownMenuBox>
  );
}
