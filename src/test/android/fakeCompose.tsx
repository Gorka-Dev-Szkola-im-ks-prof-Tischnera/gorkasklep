import { Children, createElement, isValidElement, type ReactElement, type ReactNode, useState } from 'react';
import { Pressable, Text as RNText, TextInput, View } from 'react-native';

// Compose rysuje system, więc w testach nic by nie było widać. Tu są zwykłe widoki z tymi samymi
// propsami: pokazują teksty i przyciski, ale nie wygląd.

type Props = { children?: ReactNode };

const Box = ({ children }: Props) => <View>{children}</View>;
const Label = ({ children }: Props) => <>{children}</>;

/** Tekst z dzieci elementu; etykieta pola to `<Label><Text>Email</Text></Label>`. */
function textOf(node: ReactNode): string {
  return Children.toArray(node)
    .map((child) => (isValidElement<Props>(child) ? textOf(child.props.children) : String(child)))
    .join('');
}

function FakeButton({ children, enabled = true, onClick }: Props & { enabled?: boolean; onClick?: () => void }) {
  return (
    <Pressable accessibilityRole="button" disabled={!enabled} onPress={() => onClick?.()}>
      {children}
    </Pressable>
  );
}

/** Wiersz, który po dotknięciu się przełącza (`toggleable`), jest przyciskiem. */
function FakeRow({ children, modifiers = [] }: Props & { modifiers?: ({ onToggle?: () => void } | undefined)[] }) {
  const onToggle = modifiers.find((modifier) => modifier?.onToggle)?.onToggle;
  return onToggle ? <Pressable onPress={onToggle}>{children}</Pressable> : <View>{children}</View>;
}

type NativeState = { get: () => string; set: (value: string) => void };

function OutlinedTextField({ children, enabled = true, value, onValueChange }: Props & {
  enabled?: boolean;
  value?: NativeState;
  onValueChange?: (value: string) => void;
}) {
  // Jak prawdziwe pole: bez `value` samo trzyma wpisany tekst i traci go po odmontowaniu.
  const [text, setText] = useState(value?.get() ?? '');
  const label = Children.toArray(children).find((child) => isValidElement(child) && child.type === Label);
  return (
    <View>
      <TextInput
        accessibilityLabel={textOf((label as ReactElement<Props>).props.children)}
        editable={enabled}
        value={text}
        onChangeText={(next) => {
          setText(next);
          value?.set(next);
          onValueChange?.(next);
        }}
      />
      {children}
    </View>
  );
}
OutlinedTextField.Label = Label;
OutlinedTextField.SupportingText = Box;

function useNativeState(initial: string): NativeState {
  const [state] = useState(() => {
    let current = initial;
    return {
      get: () => current,
      set: (next: string) => {
        current = next;
      },
    };
  });
  return state;
}

export const compose = {
  Host: Box,
  Column: Box,
  Row: FakeRow,
  RadioButton: () => null,
  Text: ({ children }: Props) => createElement(RNText, null, children),
  Button: FakeButton,
  OutlinedButton: FakeButton,
  TextButton: FakeButton,
  OutlinedTextField,
  Image: () => null,
  Spacer: () => null,
  CircularProgressIndicator: () => null,
  useMaterialColors: () => new Proxy({}, { get: () => '#000000' }),
  useNativeState,
};
