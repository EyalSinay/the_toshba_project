'use client';

import { useEffect } from 'react';

const MESSAGE = 'יש שינויים שלא נשמרו. לעזוב את הדף?';

/**
 * Asks before a reload or a closed tab, and before following a link in the app.
 * `onLinks` can differ for a page that saves by itself when it's left by a link.
 */
export function useBeforeUnload(onUnload: boolean, onLinks = onUnload) {
  useEffect(() => {
    if (!onUnload) return;
    function handleUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener('beforeunload', handleUnload);
    return () => window.removeEventListener('beforeunload', handleUnload);
  }, [onUnload]);

  useEffect(() => {
    if (!onLinks) return;
    // Next.js has no navigation guard, so link clicks are caught before it sees them.
    function handleClick(event: MouseEvent) {
      const link = (event.target as Element).closest('a');
      const href = link?.getAttribute('href');
      if (!link || !href || href.startsWith('#')) return;
      if (link.target === '_blank' || event.metaKey || event.ctrlKey) return;
      if (window.confirm(MESSAGE)) return;
      event.preventDefault();
      event.stopPropagation();
    }
    document.addEventListener('click', handleClick, true);
    return () => document.removeEventListener('click', handleClick, true);
  }, [onLinks]);
}
