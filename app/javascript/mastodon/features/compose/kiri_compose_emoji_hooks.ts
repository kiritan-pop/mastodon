import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useStore } from 'react-redux';

import { useAppSelector } from '@/mastodon/store';
import type { RootState } from '@/mastodon/store';

import {
  decodeComposeEmoji,
  encodeComposeEmoji,
  isProfileShortcode,
  toComposeDisplayOffset,
  toComposeTextOffset,
} from './kiri_compose_emoji';
import {
  selectProfileEmoji,
  useProfileEmojis,
} from './kiri_profile_emoji_hooks';
import type {
  ComposeEmojiImage,
  ComposeEmojiImages,
} from './kiri_profile_emoji_hooks';

const FONT = '16px kiri-emoji-blank';

let fontPromise: Promise<boolean> | undefined;

function loadBlankFont() {
  fontPromise ??= (async () => {
    // Not available in test environments.
    if (!('fonts' in document)) {
      return false;
    }
    try {
      const fonts = await document.fonts.load(FONT, '\u{10E000}');
      return fonts.length > 0;
    } catch {
      return false;
    }
  })();
  return fontPromise;
}

interface UseComposeEmojiOptions {
  text: string;
  disabled: boolean;
  textAreaRef: React.RefObject<HTMLTextAreaElement | null>;
  /** Called when shortcodes turned into emoji (or back) after being typed. */
  onReplace: () => void;
}

/**
 * Displays custom and profile emoji in the composer's textarea as private use
 * characters, see kiri_compose_emoji.ts. Falls back to shortcodes if they can't
 * be shown.
 */
export function useComposeEmoji({
  text,
  disabled,
  textAreaRef,
  onReplace,
}: UseComposeEmojiOptions) {
  const store = useStore<RootState>();
  const customEmojis = useAppSelector((state) => state.emojis.custom);
  const profileEmojis = useProfileEmojis(text, disabled);
  const emojis = useMemo<ComposeEmojiImages>(
    () => ({ ...customEmojis, ...profileEmojis }),
    [customEmojis, profileEmojis],
  );
  const [isFontLoaded, setIsFontLoaded] = useState(false);
  const [failed, setFailed] = useState<readonly string[]>([]);

  useEffect(() => {
    let isMounted = true;
    void loadBlankFont().then((isLoaded) => {
      if (isMounted) {
        setIsFontLoaded(isLoaded);
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  const canShow = useCallback(
    (shortcode: string, emoji: ComposeEmojiImage | undefined) =>
      isFontLoaded && !disabled && !!emoji?.url && !failed.includes(shortcode),
    [disabled, failed, isFontLoaded],
  );
  const latestIsAvailable = useCallback(
    (shortcode: string) => canShow(shortcode, emojis[shortcode]),
    [canShow, emojis],
  );

  // While an IME is composing, the textarea has to be left exactly as it is.
  const isComposingRef = useRef(false);
  const [composingValue, setComposingValue] = useState<string | null>(null);

  // Whoever changes the text also takes care of the caret, so which emoji can be
  // shown is updated right away in that case.
  const [applied, setApplied] = useState({
    text,
    isAvailable: latestIsAvailable,
  });
  if (applied.text !== text) {
    setApplied({ text, isAvailable: latestIsAvailable });
  }
  const { isAvailable } = applied;

  // Otherwise (e.g. an account was loaded) the textarea changes without any user
  // input, which would move the caret to the end. So remember where it was.
  const previousRef = useRef<{
    value: string;
    caret: { start: number; end: number } | null;
  } | null>(null);
  useEffect(() => {
    if (isAvailable === latestIsAvailable) {
      return;
    }

    const textArea = textAreaRef.current;
    if (textArea && !isComposingRef.current) {
      const { value, selectionStart, selectionEnd } = textArea;
      previousRef.current = {
        value,
        caret:
          document.activeElement === textArea
            ? {
                start: toComposeTextOffset(value, selectionStart),
                end: toComposeTextOffset(value, selectionEnd),
              }
            : null,
      };
    }
    // The additional render is needed to read the caret before the value changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setApplied((current) => ({ ...current, isAvailable: latestIsAvailable }));
  }, [isAvailable, latestIsAvailable, textAreaRef]);

  useLayoutEffect(() => {
    const textArea = textAreaRef.current;
    const previous = previousRef.current;
    previousRef.current = null;
    if (!textArea || !previous || textArea.value === previous.value) {
      return;
    }

    if (previous.caret) {
      textArea.setSelectionRange(
        toComposeDisplayOffset(textArea.value, previous.caret.start),
        toComposeDisplayOffset(textArea.value, previous.caret.end),
      );
    }
    onReplace();
  }, [isAvailable, onReplace, textAreaRef]);

  const encoded = useMemo(
    () => encodeComposeEmoji(text, isAvailable),
    [isAvailable, text],
  );
  const value =
    composingValue !== null && decodeComposeEmoji(composingValue) === text
      ? composingValue
      : encoded;

  // Replaces shortcodes directly in the textarea. By doing this before React gets
  // to update the value, the caret can be kept in place.
  const replaceShortcodes = useCallback(
    (textArea: HTMLTextAreaElement) => {
      const { value, selectionStart, selectionEnd } = textArea;
      const state = store.getState();
      // Reads from the store, as profile emoji that were just typed aren't part
      // of the current text yet.
      const newValue = encodeComposeEmoji(
        decodeComposeEmoji(value),
        (shortcode) =>
          canShow(
            shortcode,
            isProfileShortcode(shortcode)
              ? selectProfileEmoji(state, shortcode)
              : state.emojis.custom[shortcode],
          ),
      );
      if (newValue === value) {
        return false;
      }

      const start = toComposeTextOffset(value, selectionStart);
      const end = toComposeTextOffset(value, selectionEnd);
      textArea.value = newValue;
      textArea.setSelectionRange(
        toComposeDisplayOffset(newValue, start),
        toComposeDisplayOffset(newValue, end),
      );
      return true;
    },
    [canShow, store],
  );

  /** Processes user input and returns the text including shortcodes. */
  const readInput = useCallback(
    (textArea: HTMLTextAreaElement) => {
      if (isComposingRef.current) {
        setComposingValue(textArea.value);
      } else {
        replaceShortcodes(textArea);
      }
      return decodeComposeEmoji(textArea.value);
    },
    [replaceShortcodes],
  );

  const onCompositionStart: React.CompositionEventHandler<HTMLTextAreaElement> =
    useCallback((event) => {
      isComposingRef.current = true;
      setComposingValue(event.currentTarget.value);
    }, []);

  const onCompositionEnd: React.CompositionEventHandler<HTMLTextAreaElement> =
    useCallback(
      (event) => {
        isComposingRef.current = false;
        setComposingValue(null);
        if (replaceShortcodes(event.currentTarget)) {
          onReplace();
        }
      },
      [onReplace, replaceShortcodes],
    );

  // Other apps and fields need to receive the shortcodes.
  const onCopy: React.ClipboardEventHandler<HTMLTextAreaElement> = useCallback(
    (event) => {
      const selected = getSelectedText(event.currentTarget);
      if (selected === null) {
        return;
      }

      event.preventDefault();
      event.clipboardData.setData('text/plain', selected);
      if (event.type === 'cut') {
        // Deprecated, but the only way to delete text that can be undone.
        // eslint-disable-next-line @typescript-eslint/no-deprecated
        document.execCommand('delete');
      }
    },
    [],
  );

  const onDragStart: React.DragEventHandler<HTMLTextAreaElement> = useCallback(
    (event) => {
      const selected = getSelectedText(event.currentTarget);
      if (selected !== null) {
        event.dataTransfer.setData('text/plain', selected);
      }
    },
    [],
  );

  const onImageError = useCallback((shortcode: string) => {
    setFailed((current) =>
      current.includes(shortcode) ? current : [...current, shortcode],
    );
  }, []);

  return {
    value,
    emojis,
    readInput,
    onImageError,
    textAreaProps: {
      onCompositionStart,
      onCompositionEnd,
      onCopy,
      onCut: onCopy,
      onDragStart,
    },
  };
}

/** Returns the selection with shortcodes, or null if it contains no emoji. */
function getSelectedText(textArea: HTMLTextAreaElement) {
  const selected = textArea.value.slice(
    textArea.selectionStart,
    textArea.selectionEnd,
  );
  const text = decodeComposeEmoji(selected);
  return text === selected ? null : text;
}
