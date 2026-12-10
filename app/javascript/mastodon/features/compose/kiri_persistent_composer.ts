import { BREAKPOINTS } from '../ui/hooks/useBreakpoint';

const MIN_PERSISTENT_HEIGHT = 500;
const STORAGE_KEY = 'kiri:composer';

export interface ComposerPosition {
  x: number;
  y: number;
}

interface PersistedComposerState {
  closed: boolean;
  pinned: boolean;
  position: ComposerPosition | null;
}

/**
 * Whether the composer is shown as a non-modal floating panel
 * (desktop layout only).
 */
export function isPersistentComposerLayout(
  size: { width: number; height: number } = {
    width: window.innerWidth,
    height: window.innerHeight,
  },
) {
  return (
    size.width >= BREAKPOINTS.openable && size.height >= MIN_PERSISTENT_HEIGHT
  );
}

/**
 * Whether a successful post should leave the composer open.
 * The floating panel stays open only while it is pinned.
 */
export function shouldKeepComposerOpen() {
  return isPersistentComposerLayout() && loadPersistedComposerState().pinned;
}

function isPosition(value: unknown): value is ComposerPosition {
  return (
    typeof value === 'object' &&
    value !== null &&
    'x' in value &&
    'y' in value &&
    typeof value.x === 'number' &&
    typeof value.y === 'number'
  );
}

export function loadPersistedComposerState(): PersistedComposerState {
  try {
    const parsed: unknown = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? '{}',
    );
    if (typeof parsed === 'object' && parsed !== null) {
      return {
        closed: 'closed' in parsed && parsed.closed === true,
        pinned: 'pinned' in parsed ? parsed.pinned !== false : true,
        position:
          'position' in parsed && isPosition(parsed.position)
            ? parsed.position
            : null,
      };
    }
  } catch {
    // Ignore malformed or unavailable storage.
  }

  return { closed: false, pinned: true, position: null };
}

export function savePersistedComposerState(
  changes: Partial<PersistedComposerState>,
) {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...loadPersistedComposerState(), ...changes }),
    );
  } catch {
    // Storage may be unavailable (e.g. private browsing); persistence is optional.
  }
}
