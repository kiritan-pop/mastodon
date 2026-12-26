import {
  decodeComposeEmoji,
  encodeComposeEmoji,
  findDisplayedEmoji,
  findProfileShortcodes,
  toComposeDisplayOffset,
  toComposeTextOffset,
} from './kiri_compose_emoji';

const known = new Set([
  'blob',
  'kiritan',
  'ab',
  '34',
  '100',
  '@admin',
  '@Admin',
  '@a',
  '@some.user-name_1',
  '@admin@example.com',
  '@admin@sub.xn--example-x.jp',
]);
const encode = (text: string) =>
  encodeComposeEmoji(text, (shortcode) => known.has(shortcode));
const shortcodes = (text: string) =>
  findDisplayedEmoji(encode(text)).map(({ shortcode }) => shortcode);

describe('encodeComposeEmoji', () => {
  test('replaces known emoji with a single character', () => {
    const display = encode('a :blob: b');
    expect(Array.from(display)).toHaveLength(5);
    expect(display.startsWith('a ')).toBe(true);
    expect(display.endsWith(' b')).toBe(true);
  });

  test('uses the same character for the same emoji', () => {
    const [first, second, third] = Array.from(encode(':blob::blob::ab:'));
    expect(first).toBe(second);
    expect(first).not.toBe(third);
  });

  test.for([
    ['consecutive emoji', ':blob::kiritan:', ['blob', 'kiritan']],
    ['emoji without surrounding spaces', '丼:blob:丼', ['blob']],
    ['emoji next to Unicode emoji', '😭:blob:👨‍👩‍👧', ['blob']],
    ['numeric shortcodes', ':100: 点', ['100']],
    ['unknown emoji', ':unknown: :blob', []],
    ['object prototype keys', ':constructor:', []],
    ['times', '12:34:56', []],
    ['strings that only resemble times', '1:34:56 v2:34:56', ['34', '34']],
    // The server reads this as `:ab:` followed by `blob:`.
    ['shared colons', ':ab:blob:', ['ab']],
    ['unknown emoji with shared colons', ':xx:blob:', []],
    ['profile emoji', 'a :@admin: b', ['@admin']],
    ['profile emoji with a single letter', ':@a:', ['@a']],
    [
      'profile emoji with punctuation',
      ':@some.user-name_1:',
      ['@some.user-name_1'],
    ],
    [
      'profile emoji with a domain',
      ':@admin@example.com:',
      ['@admin@example.com'],
    ],
    [
      'profile emoji with a subdomain',
      ':@admin@sub.xn--example-x.jp:',
      ['@admin@sub.xn--example-x.jp'],
    ],
    ['the case of profile emoji', ':@admin::@Admin:', ['@admin', '@Admin']],
    ['profile emoji without surrounding spaces', '丼:@admin:丼', ['@admin']],
    [
      'profile emoji next to other emoji',
      ':blob::@admin:😭:@a::ab:',
      ['blob', '@admin', '@a', 'ab'],
    ],
    ['unknown profile emoji', ':@unknown: :@admin@unknown.example:', []],
    ['incomplete profile emoji', ':@admin :@admin@: @admin: :@:', []],
    ['invalid profile emoji', ':@admin.: :@ad min: :@admin@example.com-:', []],
    // The server only accepts profile emoji which aren't next to a digit.
    ['profile emoji after a digit', '1:@admin:', []],
    ['profile emoji before a digit', ':@admin:1', []],
    ['profile emoji next to full-width digits', '１:@admin: :@admin:２', []],
    ['custom emoji after an excluded one', '1:@admin:blob:', ['blob']],
    ['digits in a separate line', '1\n:@admin:\n1', ['@admin']],
  ] as const)('handles %s', ([, text, expected]) => {
    expect(shortcodes(text)).toEqual(expected);
  });
});

describe('decodeComposeEmoji', () => {
  test.for([
    '',
    'plain text',
    ':blob:',
    ':blob::kiritan: 😭\n:unknown: 12:34:56 :ab:blob:',
    ':@admin::@Admin::blob::@admin@example.com: 1:@a: :@unknown:',
  ])('restores %j', (text) => {
    expect(decodeComposeEmoji(encode(text))).toBe(text);
  });

  test('leaves unassigned private use characters alone', () => {
    expect(decodeComposeEmoji('\u{10EFFF}\u{100000}')).toBe(
      '\u{10EFFF}\u{100000}',
    );
  });
});

describe('position conversion', () => {
  const text = '😭a:blob::ab: b';
  const display = encode(text);

  test('converts every position outside of a shortcode in both directions', () => {
    // [text, display]: after 😭, a, :blob:, :ab:, the space and b.
    const positions = [
      [0, 0],
      [2, 2],
      [3, 3],
      [9, 5],
      [13, 7],
      [14, 8],
      [15, 9],
    ] as const;
    for (const [textOffset, displayOffset] of positions) {
      expect(toComposeTextOffset(display, displayOffset)).toBe(textOffset);
      expect(toComposeDisplayOffset(display, textOffset)).toBe(displayOffset);
    }
  });

  test('moves positions within a shortcode behind the emoji', () => {
    expect(toComposeDisplayOffset(display, 5)).toBe(5);
    expect(toComposeDisplayOffset(display, 10)).toBe(7);
  });

  test('limits positions to the end', () => {
    expect(toComposeDisplayOffset(display, 100)).toBe(display.length);
  });

  test('handles profile emoji', () => {
    const withProfile = encode('a:@admin@example.com:b');
    expect(toComposeTextOffset(withProfile, 3)).toBe(21);
    expect(toComposeDisplayOffset(withProfile, 21)).toBe(3);
    expect(toComposeDisplayOffset(withProfile, 5)).toBe(3);
    expect(toComposeDisplayOffset(withProfile, 22)).toBe(4);
  });
});

describe('findProfileShortcodes', () => {
  test('lists profile emoji once, whether they are available or not', () => {
    expect(
      findProfileShortcodes(
        ':@admin: :blob: :@unknown@example.com::@admin: 1:@a: :@incomplete',
      ),
    ).toEqual(['@admin', '@unknown@example.com']);
  });

  test('returns nothing for text without profile emoji', () => {
    expect(findProfileShortcodes('@admin :blob: 12:34:56')).toEqual([]);
  });
});
