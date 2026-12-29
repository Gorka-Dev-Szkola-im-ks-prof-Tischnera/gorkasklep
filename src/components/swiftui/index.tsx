import {
  Button,
  Form,
  Host,
  HStack,
  Image,
  ProgressView,
  Section,
  SecureField,
  Spacer,
  Text,
  TextField,
  useNativeState,
  VStack,
} from '@expo/ui/swift-ui';
import {
  accessibilityLabel,
  autocorrectionDisabled,
  buttonBorderShape,
  buttonStyle,
  contentShape,
  controlSize,
  disabled,
  font,
  foregroundStyle,
  frame,
  keyboardType,
  lineLimit,
  listRowBackground,
  listRowInsets,
  listRowSeparator,
  onSubmit,
  scrollContentBackground,
  scrollDismissesKeyboard,
  shapes,
  submitLabel,
  textContentType,
  textInputAutocapitalization,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { useRef, useState, type ComponentProps, type ReactNode } from 'react';

import { useT } from '@/i18n';
import { layout, useAppTheme } from '@/theme';

// Klocki SwiftUI dla ekranów `.ios.tsx`. Importuj ten plik tylko z plików `.ios.tsx`: na Androidzie
// `@expo/ui/swift-ui` nie istnieje. Wszystko poza `FormScreen` renderuj wewnątrz `Host`.

const HAS_GLASS = isLiquidGlassAvailable();
const PROMINENT = HAS_GLASS ? 'glassProminent' : 'borderedProminent';
const REGULAR = HAS_GLASS ? 'glass' : 'bordered';

type SystemImage = ComponentProps<typeof Image>['systemName'];

/** Cały ekran jako natywny `Form`. Przewijanie, klawiaturę i odstępy od pasków obsługuje system. */
export function FormScreen({ children }: { children: ReactNode }) {
  const { scheme, colors } = useAppTheme();
  return (
    <Host colorScheme={scheme} seedColor={colors.primary} style={[layout.screen, { backgroundColor: colors.background }]}>
      <Form modifiers={[scrollDismissesKeyboard('interactively'), scrollContentBackground('hidden')]}>{children}</Form>
    </Host>
  );
}

type NoteTone = 'secondary' | 'normal' | 'error';

/** Akapit tekstu. */
export function Note({ children, tone = 'secondary' }: { children: string; tone?: NoteTone }) {
  const { colors } = useAppTheme();
  const color = { secondary: colors.onSurfaceVariant, normal: colors.onBackground, error: colors.error }[tone];
  return <Text modifiers={[font({ textStyle: 'subheadline' }), foregroundStyle(color)]}>{children}</Text>;
}

/** Mały tekst pod polem: błąd ma pierwszeństwo przed podpowiedzią. */
export function Supporting({ error, hint }: { error?: string; hint?: string }) {
  const { colors } = useAppTheme();
  const text = error ?? hint;
  if (!text) return null;
  return (
    <Text modifiers={[font({ textStyle: 'footnote' }), foregroundStyle(error ? colors.error : colors.onSurfaceVariant)]}>
      {text}
    </Text>
  );
}

type FormButtonProps = {
  label: string;
  onPress: () => void;
  /** `prominent` = szkło w kolorze akcentu, `glass` = zwykłe szkło, `plain` = sam tekst. */
  kind?: 'prominent' | 'glass' | 'plain';
  enabled?: boolean;
  /** Pokazuje wskaźnik obok tekstu; przycisk zablokuj osobno przez `enabled`. */
  busy?: boolean;
  destructive?: boolean;
  /** Zamiast wskaźnika i symbolu, np. logo. */
  icon?: ReactNode;
  systemImage?: SystemImage;
};

/** Przycisk na całą szerokość. */
export function FormButton({
  label,
  onPress,
  kind = 'prominent',
  enabled = true,
  busy = false,
  destructive = false,
  icon,
  systemImage,
}: FormButtonProps) {
  const { colors } = useAppTheme();
  let color = kind === 'prominent' ? colors.onPrimary : colors.primary;
  if (destructive) color = colors.error;
  if (!enabled) color = colors.onSurfaceVariant;
  return (
    <Button
      role={destructive ? 'destructive' : undefined}
      onPress={onPress}
      modifiers={[
        buttonStyle(kind === 'prominent' ? PROMINENT : kind === 'glass' ? REGULAR : 'borderless'),
        buttonBorderShape('capsule'),
        controlSize('large'),
        // Barwiony jest tylko główny przycisk; zwykłe szkło zostaje przezroczyste.
        ...(kind === 'prominent' ? [tint(colors.primary)] : []),
        disabled(!enabled),
      ]}
    >
      <HStack spacing={8} modifiers={[frame({ maxWidth: Infinity })]}>
        {busy ? <ProgressView /> : (icon ?? (systemImage && <Image systemName={systemImage} color={color} />))}
        <Text modifiers={[font({ textStyle: 'headline' }), foregroundStyle(color)]}>{label}</Text>
      </HStack>
    </Button>
  );
}

/** Przyciski pod formularzem, bez tła karty. `error` pokazuje się nad nimi. */
export function FormActions({ children, error }: { children: ReactNode; error?: string | null }) {
  return (
    <Section>
      <VStack
        spacing={12}
        modifiers={[
          listRowBackground('clear'),
          listRowInsets({ top: 0, leading: 0, bottom: 0, trailing: 0 }),
          listRowSeparator('hidden'),
        ]}
      >
        {error && <Note tone="error">{error}</Note>}
        {children}
      </VStack>
    </Section>
  );
}

type FormTextFieldProps = {
  label: string;
  onChange: (text: string) => void;
  onBlur?: () => void;
  /** Natywny stan, jeśli ekran sam zmienia tekst; inaczej wystarczy `initialValue`. */
  text?: ReturnType<typeof useNativeState<string>>;
  initialValue?: string;
  error?: string;
  hint?: string;
  enabled?: boolean;
  /** Pole hasła z przyciskiem podglądu. */
  secure?: boolean;
  multiline?: boolean;
  maxLength?: number;
  /** Jednostka po prawej, np. „zł”. */
  unit?: string;
  keyboard?: Parameters<typeof keyboardType>[0];
  contentType?: Parameters<typeof textContentType>[0];
  capitalization?: Parameters<typeof textInputAutocapitalization>[0];
  /** Klawisz „Gotowe” wysyła formularz. */
  onDone?: () => void;
};

/** Wiersz formularza z polem tekstowym, błędem i podpowiedzią. */
export function FormTextField({
  label,
  onChange,
  onBlur,
  text,
  initialValue = '',
  error,
  hint,
  enabled = true,
  secure = false,
  multiline = false,
  maxLength,
  unit,
  keyboard = 'default',
  contentType,
  capitalization = 'sentences',
  onDone,
}: FormTextFieldProps) {
  const t = useT();
  const { colors } = useAppTheme();
  const ownText = useNativeState(initialValue);
  const [visible, setVisible] = useState(false);
  const hadFocus = useRef(false);

  const isTechnical = secure || capitalization === 'never';
  const field = {
    text: text ?? ownText,
    placeholder: label,
    maxLength,
    onTextChange: onChange,
    onFocusChange: (focused: boolean) => {
      // Podgląd hasła podmienia pole, a zgłoszenie bez wcześniejszego fokusu to nie opuszczenie pola.
      if (!focused && hadFocus.current) onBlur?.();
      hadFocus.current = focused;
    },
    modifiers: [
      accessibilityLabel(label),
      keyboardType(keyboard),
      textInputAutocapitalization(isTechnical ? 'never' : capitalization),
      autocorrectionDisabled(isTechnical),
      disabled(!enabled),
      ...(contentType ? [textContentType(contentType)] : []),
      ...(multiline ? [lineLimit({ min: 4, max: 10 })] : [submitLabel('done')]),
      ...(onDone ? [onSubmit(onDone)] : []),
    ],
  };

  return (
    <VStack alignment="leading" spacing={4}>
      <HStack spacing={8}>
        {secure && !visible ? (
          <SecureField {...field} />
        ) : (
          <TextField {...field} axis={multiline ? 'vertical' : 'horizontal'} />
        )}
        {unit && <Text modifiers={[foregroundStyle(colors.onSurfaceVariant)]}>{unit}</Text>}
        {secure && (
          <Button
            onPress={() => setVisible(!visible)}
            modifiers={[buttonStyle('borderless'), accessibilityLabel(visible ? t('password.hide') : t('password.show'))]}
          >
            <Image systemName={visible ? 'eye.slash' : 'eye'} color={colors.onSurfaceVariant} />
          </Button>
        )}
      </HStack>
      <Supporting error={error} hint={hint} />
    </VStack>
  );
}

type NavigationRowProps = {
  title: string;
  subtitle?: string;
  systemImage?: SystemImage;
  /** Zamiast symbolu, np. zdjęcie profilowe. */
  icon?: ReactNode;
  destructive?: boolean;
  /** Zaznaczenie zamiast strzałki (wybór z listy). */
  selected?: boolean;
  enabled?: boolean;
  onPress: () => void;
};

/** Klikalny wiersz listy: strzałka, a przy `selected` znacznik wyboru. */
export function NavigationRow({
  title,
  subtitle,
  systemImage,
  icon,
  destructive = false,
  selected,
  enabled = true,
  onPress,
}: NavigationRowProps) {
  const { colors } = useAppTheme();
  let trailing: ReactNode = <Image systemName="chevron.right" size={13} color={colors.outline} />;
  if (selected !== undefined) trailing = selected && <Image systemName="checkmark" size={16} color={colors.primary} />;
  else if (destructive) trailing = null;
  return (
    <Button onPress={onPress} modifiers={[buttonStyle('plain'), disabled(!enabled)]}>
      {/* `contentShape`: dotyk działa na całym wierszu, także na pustym miejscu. */}
      <HStack spacing={12} modifiers={[contentShape(shapes.rectangle())]}>
        {icon ??
          (systemImage && (
            <Image
              systemName={systemImage}
              size={20}
              color={destructive ? colors.error : colors.primary}
              modifiers={[frame({ width: 28 })]}
            />
          ))}
        <VStack alignment="leading" spacing={2}>
          <Text modifiers={[foregroundStyle(destructive ? colors.error : colors.onSurface)]}>{title}</Text>
          {subtitle && (
            <Text modifiers={[font({ textStyle: 'footnote' }), foregroundStyle(colors.onSurfaceVariant)]}>
              {subtitle}
            </Text>
          )}
        </VStack>
        <Spacer />
        {trailing}
      </HStack>
    </Button>
  );
}
