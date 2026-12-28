import type { ContentNode } from '@/domain/content/document';
import type { ImageStatusMap } from '@/lib/image-status-map';
import { ContentRenderer } from './content-renderer';

interface ComparedVersion {
  title: string;
  content: ContentNode;
  isOwner: boolean;
  imageStatuses: ImageStatusMap;
}

interface RevisionComparisonProps {
  current: ComparedVersion | null;
  proposed: ComparedVersion;
  proposedLabel?: string;
}

/** The current and the proposed version side by side, with any title change above. */
export function RevisionComparison({
  current,
  proposed,
  proposedLabel = 'גרסה מוצעת',
}: RevisionComparisonProps) {
  return (
    <div className="space-y-4">
      {current && current.title !== proposed.title && (
        <div className="alert alert-warning">
          <p className="mb-1 text-xs font-medium">שינוי כותרת</p>
          <p>
            <del className="text-gray-600">{current.title}</del>
          </p>
          <p>
            <ins className="font-medium text-gray-900 no-underline">{proposed.title}</ins>
          </p>
        </div>
      )}
      <div className="grid gap-4 xl:grid-cols-2">
        <VersionCard label="גרסה נוכחית" version={current} />
        <VersionCard label={proposedLabel} version={proposed} highlighted />
      </div>
    </div>
  );
}

interface VersionCardProps {
  label: string;
  version: ComparedVersion | null;
  highlighted?: boolean;
}

function VersionCard({ label, version, highlighted }: VersionCardProps) {
  return (
    <section>
      <h2
        className={`mb-2 text-sm font-semibold ${highlighted ? 'text-blue-700' : 'text-gray-600'}`}
      >
        {label}
      </h2>
      <div
        className={`card p-4 sm:p-6 ${highlighted ? 'border-blue-200 ring-1 ring-blue-200' : ''}`}
      >
        {version ? (
          <>
            <h3 className="mb-3 font-serif text-xl font-bold">{version.title}</h3>
            <ContentRenderer
              content={version.content}
              isOwner={version.isOwner}
              imageStatuses={version.imageStatuses}
            />
          </>
        ) : (
          <p className="text-sm text-gray-600">אין גרסה מאושרת</p>
        )}
      </div>
    </section>
  );
}
