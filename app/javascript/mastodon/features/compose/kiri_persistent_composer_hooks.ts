import { useEffect, useRef } from 'react';

import {
  getComposerTextarea,
  showComposer,
} from '@/mastodon/reducers/slices/composer';
import { useAppDispatch, useAppSelector } from '@/mastodon/store';

import {
  isPersistentComposerLayout,
  loadPersistedComposerState,
  savePersistedComposerState,
} from './kiri_persistent_composer';

/**
 * Opens the composer on page load in the persistent (desktop) layout unless
 * the user closed it last time, and remembers when it gets closed or reopened.
 */
export function usePersistentComposerOpenState({
  isPersistent,
  enabled,
}: {
  isPersistent: boolean;
  enabled: boolean;
}) {
  const dispatch = useAppDispatch();
  const displayState = useAppSelector((state) => state.composer.displayState);
  const hasAutoOpenedRef = useRef(false);
  const previousDisplayStateRef = useRef(displayState);

  useEffect(() => {
    if (!enabled || !isPersistent || hasAutoOpenedRef.current) {
      return;
    }
    hasAutoOpenedRef.current = true;

    if (displayState === 'hidden' && !loadPersistedComposerState().closed) {
      dispatch(showComposer());
    }
  }, [enabled, isPersistent, displayState, dispatch]);

  useEffect(() => {
    const previous = previousDisplayStateRef.current;
    previousDisplayStateRef.current = displayState;

    if (!isPersistent || previous === displayState) {
      return;
    }

    savePersistedComposerState({ closed: displayState === 'hidden' });
  }, [isPersistent, displayState]);
}

/**
 * In the persistent layout the composer stays open next to the timeline, so
 * Escape should only close it when the key press happens inside the composer.
 */
export function shouldIgnoreComposerEscape(event: KeyboardEvent) {
  if (!isPersistentComposerLayout()) {
    return false;
  }

  const form = getComposerTextarea()?.closest('form');
  return !(event.target instanceof Node && form?.contains(event.target));
}
