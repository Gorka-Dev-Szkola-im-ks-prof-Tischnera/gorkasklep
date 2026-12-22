import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { MESSAGE_MAX } from '@/api/chat';
import { spacing, useAppTheme } from '@/theme';

/** Pole wiadomości z przyciskiem wysyłania. */
export function Composer({ onSend }: { onSend: (body: string) => void }) {
  const { colors } = useAppTheme();
  const [text, setText] = useState('');
  const canSend = text.trim().length > 0;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.small, padding: spacing.small }}>
      <TextInput
        value={text}
        onChangeText={setText}
        multiline
        maxLength={MESSAGE_MAX}
        placeholder="Napisz wiadomość"
        placeholderTextColor={colors.onSurfaceVariant}
        accessibilityLabel="Treść wiadomości"
        style={{
          flex: 1,
          minHeight: 48,
          maxHeight: 132,
          paddingHorizontal: 16,
          paddingVertical: 12,
          borderRadius: 24,
          fontSize: 16,
          color: colors.onSurface,
          backgroundColor: colors.surfaceContainerHigh,
        }}
      />
      <Pressable
        disabled={!canSend}
        onPress={() => {
          onSend(text);
          setText('');
        }}
        accessibilityRole="button"
        accessibilityLabel="Wyślij"
        accessibilityState={{ disabled: !canSend }}
        style={{
          width: 48,
          height: 48,
          borderRadius: 24,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: canSend ? colors.primary : colors.surfaceContainerHigh,
        }}
      >
        <Ionicons name="send" size={20} color={canSend ? colors.onPrimary : colors.onSurfaceVariant} />
      </Pressable>
    </View>
  );
}
