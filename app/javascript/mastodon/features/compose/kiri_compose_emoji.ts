/**
 * Shows custom and profile emoji as images inside the composer's textarea.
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

// Same as SCAN_RE in app/models/custom_emoji.rb and, for profile emoji,
// app/lib/friends/profile_emoji/emoji.rb. The conditions for the surrounding
// text are checked separately, as iOS 15 doesn't support lookbehinds.
const CUSTOM_SHORTCODE = '[a-zA-Z0-9_]{2,}';
const PROFILE_SHORTCODE =
  '@[a-zA-Z0-9_]+(?:[.-]+[a-zA-Z0-9_]+)*(?:@[a-zA-Z0-9.-]+[a-zA-Z0-9])?';
const SHORTCODE_REGEX = new RegExp(
  `:(${CUSTOM_SHORTCODE}|${PROFILE_SHORTCODE}):`,
  'g',
);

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

/** Whether there is a digit, including full-width ones, right next to it. */
function isNextToDigit(text: string, start: number, end: number) {
  return (
    /\p{Nd}$/u.test(text.slice(Math.max(0, start - 2), start)) ||
    /^\p{Nd}/u.test(text.slice(end, end + 2))
  );
}

/** Profile emoji show the avatar of an account: `:@user:`, `:@user@domain:`. */
export function isProfileShortcode(shortcode: string) {
  return shortcode.startsWith('@');
}

function findShortcodes(text: string) {
  const regex = new RegExp(SHORTCODE_REGEX);
  const found: { start: number; end: number; shortcode: string }[] = [];
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text))) {
    const [code, shortcode = ''] = match;
    const start = match.index;
    const end = start + code.length;
    const isExcluded = isProfileShortcode(shortcode)
      ? isNextToDigit(text, start, end)
      : isInsideTime(text, start, end);

    if (isExcluded) {
      regex.lastIndex = start + 1;
    } else {
      found.push({ start, end, shortcode });
    }
  }

  return found;
}

/** Lists the profile emoji within text with shortcodes, without duplicates. */
export function findProfileShortcodes(text: string) {
  const shortcodes = findShortcodes(text)
    .map(({ shortcode }) => shortcode)
    .filter(isProfileShortcode);
  return Array.from(new Set(shortcodes));
}

/** Converts text with shortcodes to what the textarea should contain. */
export function encodeComposeEmoji(
  text: string,
  isAvailable: (shortcode: string) => boolean,
) {
  let display = '';
  let lastIndex = 0;

  for (const { start, end, shortcode } of findShortcodes(text)) {
    const char = isAvailable(shortcode) ? shortcodeToChar(shortcode) : null;
    if (char) {
      display += text.slice(lastIndex, start) + char;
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
