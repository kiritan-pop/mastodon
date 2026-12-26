/**
 * Shows custom emoji as images inside the composer's textarea.
 *
 * A textarea can only hold text, so every known `:shortcode:` is displayed as a
 * single private use character. A dedicated font renders those characters as
 * blank, fixed-width glyphs and the actual images are drawn on top of them.
 *
 * "text" is what gets stored in Redux and posted (with shortcodes), "display" is
 * what the textarea contains (with private use characters).
 */

// The end of plane 16. The start of the plane is avoided on purpose, as Apple
// uses it for SF Symbols. Must match the range covered by the blank font.
const FIRST_CODE_POINT = 0x10e000;
const MAX_EMOJIS = 0x1000;
const DISPLAY_CHAR_REGEX = /[\u{10E000}-\u{10EFFF}]/gu;

// Same as SCAN_RE in app/models/custom_emoji.rb, except for the exclusion of
// time-like strings. That needs a lookbehind, which iOS 15 doesn't support.
const SHORTCODE_REGEX = /:([a-zA-Z0-9_]{2,}):/g;

const charByShortcode = new Map<string, string>();
const shortcodeByChar = new Map<string, string>();

function shortcodeToChar(shortcode: string) {
  const existing = charByShortcode.get(shortcode);
  if (existing) {
    return existing;
  }
  if (charByShortcode.size >= MAX_EMOJIS) {
    return null;
  }

  const char = String.fromCodePoint(FIRST_CODE_POINT + charByShortcode.size);
  charByShortcode.set(shortcode, char);
  shortcodeByChar.set(char, shortcode);
  return char;
}

function isInsideTime(text: string, start: number, end: number) {
  return (
    /^\d{2}$/.test(text.slice(Math.max(0, start - 2), start)) &&
    /^\d{2}/.test(text.slice(end, end + 2))
  );
}

/** Converts text with shortcodes to what the textarea should contain. */
export function encodeComposeEmoji(
  text: string,
  isAvailable: (shortcode: string) => boolean,
) {
  const regex = new RegExp(SHORTCODE_REGEX);
  let display = '';
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text))) {
    const [code, shortcode = ''] = match;
    const end = match.index + code.length;

    if (isInsideTime(text, match.index, end)) {
      regex.lastIndex = match.index + 1;
      continue;
    }

    const char = isAvailable(shortcode) ? shortcodeToChar(shortcode) : null;
    if (char) {
      display += text.slice(lastIndex, match.index) + char;
      lastIndex = end;
    }
  }

  return display + text.slice(lastIndex);
}

/** Converts the contents of the textarea back to text with shortcodes. */
export function decodeComposeEmoji(display: string) {
  return display.replace(DISPLAY_CHAR_REGEX, (char) => {
    const shortcode = shortcodeByChar.get(char);
    return shortcode ? `:${shortcode}:` : char;
  });
}

/** Converts a position in the textarea to a position in the text. */
export function toComposeTextOffset(display: string, offset: number) {
  return decodeComposeEmoji(display.slice(0, offset)).length;
}

/**
 * Converts a position in the text to a position in the textarea.
 * Positions within a shortcode end up behind the emoji.
 */
export function toComposeDisplayOffset(display: string, textOffset: number) {
  let displayPosition = 0;
  let textPosition = 0;

  for (const { index, shortcode } of findDisplayedEmoji(display)) {
    const textIndex = textPosition + (index - displayPosition);
    if (textOffset <= textIndex) {
      break;
    }
    displayPosition = index + DISPLAY_CHAR_LENGTH;
    textPosition = textIndex + shortcode.length + 2;
    if (textOffset <= textPosition) {
      return displayPosition;
    }
  }

  return Math.min(
    displayPosition + (textOffset - textPosition),
    display.length,
  );
}

// Characters outside of the BMP take up two UTF-16 code units.
export const DISPLAY_CHAR_LENGTH = 2;

/** Lists the emoji within the contents of the textarea. */
export function findDisplayedEmoji(display: string) {
  const emojis: { index: number; shortcode: string }[] = [];
  for (const match of display.matchAll(DISPLAY_CHAR_REGEX)) {
    const shortcode = shortcodeByChar.get(match[0]);
    if (shortcode) {
      emojis.push({ index: match.index, shortcode });
    }
  }
  return emojis;
}
