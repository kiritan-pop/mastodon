import { useCallback, useEffect, useRef, useState } from 'react';

import {
  getComposerTextarea,
  showComposer,
} from '@/mastodon/reducers/slices/composer';
import { useAppDispatch, useAppSelector } from '@/mastodon/store';

import type { ComposerPosition } from './kiri_persistent_composer';
import {
  isPersistentComposerLayout,
  loadPersistedComposerState,
  savePersistedComposerState,
} from './kiri_persistent_composer';

const DRAG_HANDLE_SELECTOR = '[data-composer-drag-handle]';
const NON_DRAGGABLE_SELECTOR = 'button, a, input, select, textarea';

function clampToViewport(position: ComposerPosition, element: HTMLElement) {
  const maxX = Math.max(0, window.innerWidth - element.offsetWidth);
  const maxY = Math.max(0, window.innerHeight - element.offsetHeight);

  return {
    x: Math.min(Math.max(0, position.x), maxX),
    y: Math.min(Math.max(0, position.y), maxY),
  };
}

function isDragHandleTarget(target: EventTarget) {
  return (
    target instanceof Element &&
    !!target.closest(DRAG_HANDLE_SELECTOR) &&
    !target.closest(NON_DRAGGABLE_SELECTOR)
  );
}

/**
 * Lets the composer panel be moved by dragging its header. The position is
 * kept inside the viewport and remembered across page loads.
 */
export function useComposerDrag({
  enabled,
  rootRef,
}: {
  enabled: boolean;
  rootRef: React.RefObject<HTMLDivElement | null>;
}) {
  const [position, setPositionState] = useState(
    () => loadPersistedComposerState().position,
  );
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{
    pointerId: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const positionRef = useRef(position);

  const setPosition = useCallback((next: ComposerPosition | null) => {
    positionRef.current = next;
    setPositionState(next);
  }, []);

  const onPointerDown = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!enabled || event.button !== 0 || !isDragHandleTarget(event.target)) {
        return;
      }

      const rect = event.currentTarget.getBoundingClientRect();
      dragRef.current = {
        pointerId: event.pointerId,
        offsetX: event.clientX - rect.left,
        offsetY: event.clientY - rect.top,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
      event.preventDefault();
      setIsDragging(true);
    },
    [enabled],
  );

  const onPointerMove = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (drag?.pointerId !== event.pointerId) {
        return;
      }

      setPosition(
        clampToViewport(
          {
            x: event.clientX - drag.offsetX,
            y: event.clientY - drag.offsetY,
          },
          event.currentTarget,
        ),
      );
    },
    [setPosition],
  );

  const onPointerUp = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (dragRef.current?.pointerId !== event.pointerId) {
        return;
      }

      dragRef.current = null;
      event.currentTarget.releasePointerCapture(event.pointerId);
      setIsDragging(false);
      savePersistedComposerState({ position: positionRef.current });
    },
    [],
  );

  const onDoubleClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (!enabled || !isDragHandleTarget(event.target)) {
        return;
      }

      setPosition(null);
      savePersistedComposerState({ position: null });
    },
    [enabled, setPosition],
  );

  useEffect(() => {
    const element = rootRef.current;
    if (!enabled || !element) {
      return;
    }

    const keepInViewport = () => {
      const current = positionRef.current;
      if (!current) {
        return;
      }

      const clamped = clampToViewport(current, element);
      if (clamped.x !== current.x || clamped.y !== current.y) {
        setPosition(clamped);
      }
    };

    keepInViewport();
    const observer = new ResizeObserver(keepInViewport);
    observer.observe(element);
    window.addEventListener('resize', keepInViewport);

    return () => {
      observer.disconnect();
      window.removeEventListener('resize', keepInViewport);
    };
  }, [enabled, rootRef, setPosition]);

  const style: React.CSSProperties | undefined =
    enabled && position
      ? { left: position.x, top: position.y, right: 'auto', bottom: 'auto' }
      : undefined;

  return {
    isDragging,
    style,
    handlers: enabled
      ? {
          onPointerDown,
          onPointerMove,
          onPointerUp,
          onPointerCancel: onPointerUp,
          onDoubleClick,
        }
      : {},
  };
}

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
/**
 * Whether the floating composer stays open after posting. Defaults to pinned
 * and is remembered per browser.
 */
export function useComposerPinned() {
  const [pinned, setPinned] = useState(
    () => loadPersistedComposerState().pinned,
  );

  const togglePinned = useCallback(() => {
    setPinned((current) => {
      const next = !current;
      savePersistedComposerState({ pinned: next });
      return next;
    });
  }, []);

  return [pinned, togglePinned] as const;
}

export function shouldIgnoreComposerEscape(event: KeyboardEvent) {
  if (!isPersistentComposerLayout()) {
    return false;
  }

  const form = getComposerTextarea()?.closest('form');
  return !(event.target instanceof Node && form?.contains(event.target));
}
