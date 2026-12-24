import type { ReactNode } from 'react';

interface DocumentLayoutProps {
  /** Side panel with the document's sources, topics, references and sages. */
  sidebar: ReactNode;
  /** Second side panel. */
  aside?: ReactNode;
  children: ReactNode;
}

/** A document beside its side panels; on narrow screens they follow it. */
export function DocumentLayout({ sidebar, aside, children }: DocumentLayoutProps) {
  return (
    <div className="flex flex-col gap-6 lg:flex-row">
      <div className="min-w-0 flex-1">{children}</div>
      {sidebar && <aside className="lg:w-52 lg:shrink-0">{sidebar}</aside>}
      {aside && <aside className="lg:w-72 lg:shrink-0">{aside}</aside>}
    </div>
  );
}

interface SnapshotTagsProps {
  snapshot: { topicsSnapshot?: unknown; sagesSnapshot?: unknown } | null;
}

function joinTexts(tags: unknown): string {
  if (!Array.isArray(tags)) return '';
  return (tags as Array<{ text: string }>).map((tag) => tag.text).join(', ');
}

/** The topics and sages lines under a document's title. */
export function SnapshotTags({ snapshot }: SnapshotTagsProps) {
  const topics = joinTexts(snapshot?.topicsSnapshot);
  const sages = joinTexts(snapshot?.sagesSnapshot);
  return (
    <>
      {topics && <p>נושאים: {topics}</p>}
      {sages && <p>חכמים: {sages}</p>}
    </>
  );
}
