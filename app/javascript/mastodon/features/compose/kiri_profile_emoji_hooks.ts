import { useEffect, useMemo, useRef } from 'react';

import { isEqual } from 'lodash';

import { lookupAccount } from '@/mastodon/actions/accounts';
import { normalizeForLookup } from '@/mastodon/reducers/accounts_map';
import { useAppDispatch, useAppSelector } from '@/mastodon/store';
import type { RootState } from '@/mastodon/store';

import { findProfileShortcodes } from './kiri_compose_emoji';

// Gives the suggestions some time to load the account first.
const LOOKUP_DELAY = 500;

export interface ComposeEmojiImage {
  url: string;
  static_url: string;
}

export type ComposeEmojiImages = Record<string, ComposeEmojiImage | undefined>;

const toAcct = (shortcode: string) => normalizeForLookup(shortcode.slice(1));

export function selectProfileEmoji(
  state: RootState,
  shortcode: string,
): ComposeEmojiImage | undefined {
  const accountId = state.accounts_map[toAcct(shortcode)];
  const account = accountId ? state.accounts.get(accountId) : undefined;
  return account && { url: account.avatar, static_url: account.avatar_static };
}

/**
 * Returns the images for all profile emoji within the text.
 * Accounts that haven't been loaded yet are looked up once.
 */
export function useProfileEmojis(text: string, disabled: boolean) {
  const dispatch = useAppDispatch();
  const shortcodes = useMemo(
    () => (disabled ? [] : findProfileShortcodes(text)),
    [disabled, text],
  );

  // Accounts are updated all the time, so only react to changes that matter.
  const emojis = useAppSelector(
    (state): ComposeEmojiImages =>
      Object.fromEntries(
        shortcodes.map((shortcode) => [
          shortcode,
          selectProfileEmoji(state, shortcode),
        ]),
      ),
    isEqual,
  );

  // Accounts that don't exist are null instead.
  const unknownAccts = useAppSelector(
    (state) =>
      shortcodes
        .map(toAcct)
        .filter((acct) => state.accounts_map[acct] === undefined),
    isEqual,
  );

  const requestedRef = useRef(new Set<string>());
  useEffect(() => {
    if (unknownAccts.length === 0) {
      return undefined;
    }

    // Starts over whenever the text changes, to wait for a pause in typing.
    const timeout = setTimeout(() => {
      const requested = requestedRef.current;
      for (const acct of unknownAccts) {
        if (!requested.has(acct)) {
          requested.add(acct);
          dispatch(lookupAccount(acct));
        }
      }
    }, LOOKUP_DELAY);
    return () => {
      clearTimeout(timeout);
    };
  }, [dispatch, text, unknownAccts]);

  return emojis;
}
