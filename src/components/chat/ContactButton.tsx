import { Button, Host, Text } from '@expo/ui/jetpack-compose';
import { fillMaxWidth } from '@expo/ui/jetpack-compose/modifiers';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import Toast from 'react-native-toast-message';

import { findConversation, startDraft } from '@/api/chatStore';
import { getErrorMessage } from '@/api/client';
import type { ListingDetails } from '@/api/listings';
import { layout, useAppTheme } from '@/theme';

/** „Napisz” do autora: otwiera istniejącą rozmowę albo pusty ekran nowej. */
export function ContactButton({ listing }: { listing: ListingDetails }) {
  const { scheme } = useAppTheme();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  const open = async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const id = await findConversation(listing.id);
      if (id) {
        router.push({ pathname: '/conversation/[id]', params: { id } });
      } else {
        startDraft(listing.id, {
          listing: {
            id: listing.id,
            name: listing.name,
            price: listing.price,
            main_image: listing.images[0]?.url ?? null,
            is_available: true,
          },
          other_user: listing.author,
        });
        router.push({ pathname: '/conversation/[id]', params: { id: 'new', listingId: listing.id } });
      }
    } catch (error) {
      Toast.show({
        type: 'error',
        text1: 'Nie udało się otworzyć rozmowy',
        text2: getErrorMessage(error, 'Spróbuj ponownie'),
      });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  return (
    <Host colorScheme={scheme} matchContents={{ vertical: true }} style={layout.fullWidth}>
      <Button enabled={!busy} modifiers={[fillMaxWidth()]} onClick={() => void open()}>
        <Text>{busy ? 'Otwieranie…' : 'Napisz'}</Text>
      </Button>
    </Host>
  );
}
