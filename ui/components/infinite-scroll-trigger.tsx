'use client';

import { useEffect, useEffectEvent, useRef } from 'react';
import { ErrorText } from './error-text';

interface InfiniteScrollTriggerProps {
  onTrigger: () => unknown;
  hasMore: boolean;
  isLoading: boolean;
  /** The last page failed, so the next try waits for the user. */
  hasFailed: boolean;
}

/** Asks for the next page when the end of the list comes near. */
export function InfiniteScrollTrigger({
  onTrigger,
  hasMore,
  isLoading,
  hasFailed,
}: InfiniteScrollTriggerProps) {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const trigger = useEffectEvent(onTrigger);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore || isLoading || hasFailed) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) trigger();
      },
      { rootMargin: '200px' },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, isLoading, hasFailed]);

  if (!hasMore) return null;
  return (
    <div ref={sentinelRef} className="py-4 text-center text-sm text-gray-600">
      {isLoading && 'טוען…'}
      {hasFailed && !isLoading && (
        <>
          <ErrorText>ההמשך לא נטען</ErrorText>
          <button type="button" className="link" onClick={() => onTrigger()}>
            ניסיון נוסף
          </button>
        </>
      )}
    </div>
  );
}
