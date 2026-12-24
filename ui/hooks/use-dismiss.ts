'use client';

import { useEffect, useEffectEvent, type RefObject } from 'react';

/**
 * Closes a popover on Escape or a press outside `ref`. The button that opens
 * the popover belongs inside `ref`, or its press would close and reopen it.
 */
export function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, onClose: () => void) {
  const close = useEffectEvent(onClose);

  useEffect(() => {
    if (!open) return;
    function handlePress(event: PointerEvent) {
      if (!ref.current?.contains(event.target as Node)) close();
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') close();
    }
    document.addEventListener('pointerdown', handlePress);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handlePress);
      document.removeEventListener('keydown', handleKey);
    };
  }, [ref, open]);
}
