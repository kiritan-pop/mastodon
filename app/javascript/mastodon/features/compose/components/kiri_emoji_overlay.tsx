import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { autoPlayGif } from '@/mastodon/initial_state';

import { DISPLAY_CHAR_LENGTH, findDisplayedEmoji } from '../kiri_compose_emoji';
import type { ComposeEmojiImages } from '../kiri_profile_emoji_hooks';

import classes from './kiri_emoji_overlay.module.scss';

interface EmojiPosition {
  shortcode: string;
  left: number;
  /** Vertical center of the line. */
  top: number;
  width: number;
}

interface EmojiOverlayProps {
  /** Contents of the textarea, with emoji as private use characters. */
  value: string;
  emojis: ComposeEmojiImages;
  lang: string;
  onImageError: (shortcode: string) => void;
}

/**
 * Draws custom and profile emoji on top of the blank characters in the composer's textarea.
 * The parent has to have the same typography as the textarea.
 *
 * The text is repeated as a single, invisible text node to find out where the
 * characters are. Wrapping the emoji in elements instead would be simpler, but
 * makes Safari space out the Japanese text around them differently.
 */
export const EmojiOverlay: React.FC<EmojiOverlayProps> = ({
  value,
  emojis: images,
  lang,
  onImageError,
}) => {
  const emojis = useMemo(() => findDisplayedEmoji(value), [value]);

  const rootRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [positions, setPositions] = useState<EmojiPosition[]>([]);

  const updatePositions = useCallback(() => {
    const root = rootRef.current;
    const textNode = textRef.current?.firstChild;
    if (!root || !textNode) {
      return;
    }

    const rootRect = root.getBoundingClientRect();
    const range = document.createRange();
    setPositions(
      emojis.map(({ index, shortcode }) => {
        range.setStart(textNode, index);
        range.setEnd(textNode, index + DISPLAY_CHAR_LENGTH);
        const { left, top, width, height } = range.getBoundingClientRect();
        return {
          shortcode,
          left: left - rootRect.left,
          top: top + height / 2 - rootRect.top,
          width,
        };
      }),
    );
  }, [emojis]);

  // Runs before painting, so the images never lag behind the text.
  useLayoutEffect(() => {
    updatePositions();

    const root = rootRef.current;
    if (!root) {
      return;
    }
    const observer = new ResizeObserver(updatePositions);
    observer.observe(root);
    document.fonts.addEventListener('loadingdone', updatePositions);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener('loadingdone', updatePositions);
    };
  }, [updatePositions]);

  if (emojis.length === 0) {
    return null;
  }

  return (
    <div
      ref={rootRef}
      className={classes.overlay}
      dir='auto'
      lang={lang}
      aria-hidden
    >
      <span ref={textRef} className={classes.text}>
        {value}
      </span>
      {positions.map(({ shortcode, ...style }, index) => {
        const emoji = images[shortcode];
        return (
          emoji && (
            <EmojiImage
              key={`${shortcode}-${index}`}
              shortcode={shortcode}
              src={autoPlayGif ? emoji.url : emoji.static_url}
              style={style}
              onError={onImageError}
            />
          )
        );
      })}
    </div>
  );
};

const EmojiImage: React.FC<{
  shortcode: string;
  src: string;
  style: React.CSSProperties;
  onError: (shortcode: string) => void;
}> = ({ shortcode, src, style, onError }) => {
  const handleError = useCallback(() => {
    onError(shortcode);
  }, [onError, shortcode]);

  return (
    <img
      src={src}
      alt=''
      className={classes.emoji}
      style={style}
      onError={handleError}
    />
  );
};
