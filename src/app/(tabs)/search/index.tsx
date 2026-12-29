import Close from '@expo/material-symbols/close.xml';
import Search from '@expo/material-symbols/search.xml';
import Tune from '@expo/material-symbols/tune.xml';
import {
  Column,
  FilledTonalButton,
  Icon,
  IconButton,
  OutlinedTextField,
  Spacer,
  Text,
  useNativeState,
} from '@expo/ui/jetpack-compose';
import { fillMaxWidth, width } from '@expo/ui/jetpack-compose/modifiers';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, View } from 'react-native';

import { Host } from '@/components/ComposeHost';
import { CenteredMessage } from '@/components/CenteredMessage';
import { CategoryChips } from '@/components/listing/CategoryChips';
import { ListingList } from '@/components/listing/ListingList';
import { usePagedListings } from '@/hooks/usePagedListings';
import { clearSearchFilters, countActiveFilters, useSearchCriteria } from '@/hooks/useSearchCriteria';
import { useT } from '@/i18n';
import { layout, spacing, useAppTheme } from '@/theme';

const SEARCH_DELAY_MS = 350;
const QUERY_MAX = 100;
const BOX = require('../../../../assets/art/box.webp') as number;

export default function SearchScreen() {
  const t = useT();
  const { scheme, colors } = useAppTheme();
  const criteria = useSearchCriteria();
  const activeFilters = countActiveFilters(criteria);

  const fieldText = useNativeState('');
  const [hasText, setHasText] = useState(false);
  // Tekst, dla którego pokazujemy wyniki; podąża za polem z opóźnieniem.
  const [query, setQuery] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const listings = usePagedListings({ ...criteria, q: query });

  const searchNow = (text: string) => {
    clearTimeout(timer.current);
    setQuery(text.trim());
  };
  const onTextChange = (text: string) => {
    setHasText(text.length > 0);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setQuery(text.trim()), SEARCH_DELAY_MS);
  };
  const clearText = () => {
    fieldText.set('');
    setHasText(false);
    searchNow('');
  };

  const clearFilters = { label: t('search.clearFilters'), onPress: clearSearchFilters };
  const clearQuery = { label: t('search.clearSearch'), onPress: clearText };
  let empty = <CenteredMessage art={BOX} message={t('listing.none')} />;
  if (activeFilters > 0) {
    empty = (
      <CenteredMessage
        art={BOX}
        message={t('search.noMatch')}
        action={clearFilters}
        secondaryAction={query ? clearQuery : undefined}
      />
    );
  } else if (query) {
    empty = <CenteredMessage art={BOX} message={t('search.noResults', { query })} action={clearQuery} />;
  }

  return (
    <View style={[layout.screen, { backgroundColor: colors.background }]}>
      {/* Odstępy są na `View`, bo `Host` nie stosuje paddingu do treści Compose. */}
      <View style={{ paddingHorizontal: 16, paddingBottom: spacing.small }}>
        <Host colorScheme={scheme} matchContents={{ vertical: true }} style={layout.fullWidth}>
          <Column verticalArrangement={{ spacedBy: spacing.small }} modifiers={[fillMaxWidth()]}>
            <OutlinedTextField
              singleLine
              value={fieldText}
              maxLength={QUERY_MAX}
              modifiers={[fillMaxWidth()]}
              keyboardOptions={{ imeAction: 'search' }}
              keyboardActions={{
                onSearch: (text) => {
                  searchNow(text);
                  Keyboard.dismiss();
                },
              }}
              onValueChange={onTextChange}
            >
              <OutlinedTextField.Placeholder><Text>{t('search.find')}</Text></OutlinedTextField.Placeholder>
              <OutlinedTextField.LeadingIcon>
                <Icon source={Search} size={24} tint={colors.onSurfaceVariant} />
              </OutlinedTextField.LeadingIcon>
              {hasText && (
                <OutlinedTextField.TrailingIcon>
                  <IconButton onClick={clearText}>
                    <Icon source={Close} size={24} tint={colors.onSurfaceVariant} contentDescription={t('search.clearText')} />
                  </IconButton>
                </OutlinedTextField.TrailingIcon>
              )}
            </OutlinedTextField>
            <FilledTonalButton
              onClick={() => {
                Keyboard.dismiss();
                router.push('/search/filters');
              }}
            >
              <Icon source={Tune} size={18} tint={colors.onSecondaryContainer} />
              <Spacer modifiers={[width(spacing.small)]} />
              <Text>{activeFilters > 0 ? t('nav.filtersCount', { count: activeFilters }) : t('nav.filters')}</Text>
            </FilledTonalButton>
          </Column>
        </Host>
      </View>
      <CategoryChips />

      <ListingList
        grid
        listings={listings}
        empty={empty}
        errorAction={activeFilters > 0 ? clearFilters : undefined}
      />
    </View>
  );
}
