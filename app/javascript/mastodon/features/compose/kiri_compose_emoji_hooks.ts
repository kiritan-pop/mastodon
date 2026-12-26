import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useAppSelector } from '@/mastodon/store';

import {
  decodeComposeEmoji,
  encodeComposeEmoji,
  toComposeDisplayOffset,
  toComposeTextOffset,
} from './kiri_compose_emoji';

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
  /** Called when text that was just typed turned into an emoji. */
  onReplace: () => void;
}

/**
 * Displays custom emoji in the composer's textarea as private use characters,
 * see kiri_compose_emoji.ts. Falls back to shortcodes if they can't be shown.
 */
export function useComposeEmoji({
  text,
  disabled,
  textAreaRef,
  onReplace,
}: UseComposeEmojiOptions) {
  const customEmojis = useAppSelector((state) => state.emojis.custom);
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

  const latestIsAvailable = useCallback(
    (shortcode: string) =>
      isFontLoaded &&
      !disabled &&
      !!customEmojis[shortcode]?.url &&
      !failed.includes(shortcode),
    [customEmojis, disabled, failed, isFontLoaded],
  );

  // Changing which emoji can be shown alters the textarea without any user input,
  // which would move the caret to the end. So remember where it was beforehand.
  const [isAvailable, setIsAvailable] = useState(() => latestIsAvailable);
  const caretRef = useRef<{ start: number; end: number } | null>(null);
  useEffect(() => {
    const textArea = textAreaRef.current;
    if (textArea && document.activeElement === textArea) {
      caretRef.current = {
        start: toComposeTextOffset(textArea.value, textArea.selectionStart),
        end: toComposeTextOffset(textArea.value, textArea.selectionEnd),
      };
    }
    // The additional render is needed to read the caret before the value changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsAvailable(() => latestIsAvailable);
  }, [latestIsAvailable, textAreaRef]);

  useLayoutEffect(() => {
    const textArea = textAreaRef.current;
    const caret = caretRef.current;
    caretRef.current = null;
    if (textArea && caret) {
      textArea.setSelectionRange(
        toComposeDisplayOffset(textArea.value, caret.start),
        toComposeDisplayOffset(textArea.value, caret.end),
      );
    }
  }, [isAvailable, textAreaRef]);

  // While an IME is composing, the textarea has to be left exactly as it is.
  const isComposingRef = useRef(false);
  const [composingValue, setComposingValue] = useState<string | null>(null);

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
      const newValue = encodeComposeEmoji(
        decodeComposeEmoji(value),
        isAvailable,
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
    [isAvailable],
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
