import { router } from 'expo-router';
import { useRef, useState } from 'react';
import Toast from 'react-native-toast-message';

import { findConversation, startDraft } from '@/api/chatStore';
import { getErrorMessage } from '@/api/client';
import type { ListingDetails } from '@/api/listings';
import { ActionButton } from '@/components/ActionButton';
import { useT } from '@/i18n';

/** „Napisz” do autora: otwiera istniejącą rozmowę albo pusty ekran nowej. */
export function ContactButton({ listing }: { listing: ListingDetails }) {
  const t = useT();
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
        text1: t('chat.openFailed'),
        text2: getErrorMessage(error, t('common.retry')),
      });
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  return <ActionButton fullWidth enabled={!busy} label={busy ? t('common.opening') : t('chat.contact')} onPress={() => void open()} />;
}
