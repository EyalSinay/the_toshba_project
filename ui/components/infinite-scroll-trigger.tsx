'use client';

import { useEffect, useEffectEvent, useRef } from 'react';

interface InfiniteScrollTriggerProps {
  onTrigger: () => unknown;
  hasMore: boolean;
  isLoading: boolean;
}

/** Asks for the next page when the end of the list comes near. */
export function InfiniteScrollTrigger({
  onTrigger,
  hasMore,
  isLoading,
}: InfiniteScrollTriggerProps) {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const trigger = useEffectEvent(onTrigger);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore || isLoading) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) trigger();
      },
      { rootMargin: '200px' },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, isLoading]);

  if (!hasMore) return null;
  return (
    <div ref={sentinelRef} className="py-4 text-center text-sm text-gray-600">
      {isLoading && 'טוען…'}
    </div>
  );
}
