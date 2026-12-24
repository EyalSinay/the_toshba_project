'use client';

import { useState, type KeyboardEvent } from 'react';

/**
 * Arrow-key navigation in a list that is driven from a text field. The active
 * item stays active while the list around it changes, and falls back to the
 * first item when it's gone.
 */
export function useListNavigation<T extends { id: string }>(items: T[]) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const found = items.findIndex((item) => item.id === activeId);
  const activeIndex = found >= 0 ? found : 0;
  const activeItem: T | undefined = items[activeIndex];

  /** Returns whether the key was an arrow that moved the active item. */
  function handleArrows(event: KeyboardEvent): boolean {
    if (items.length === 0 || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return false;
    event.preventDefault();
    const step = event.key === 'ArrowDown' ? 1 : -1;
    const next = items[(activeIndex + step + items.length) % items.length];
    setActiveId(next.id);
    document.getElementById(optionId(next.id))?.scrollIntoView({ block: 'nearest' });
    return true;
  }

  return { activeItem, setActiveId, handleArrows };
}

/** The element id of an item, for aria-activedescendant and scrolling. */
export function optionId(itemId: string): string {
  return `option-${itemId}`;
}
