import type { ReactNode } from 'react';

const WIDTHS = {
  /** Forms and short lists. */
  narrow: 'max-w-3xl',
  /** Lists and tables. */
  default: 'max-w-6xl',
  /** Documents beside their side panels. */
  wide: 'max-w-400',
};

interface PageProps {
  title: ReactNode;
  /** Line under the title: author, date, a way back. */
  subtitle?: ReactNode;
  actions?: ReactNode;
  width?: keyof typeof WIDTHS;
  children: ReactNode;
}

export function Page({ title, subtitle, actions, width = 'default', children }: PageProps) {
  return (
    <main className={`mx-auto w-full px-4 py-8 sm:px-6 ${WIDTHS[width]}`}>
      <PageHeader title={title} subtitle={subtitle} actions={actions} />
      {children}
    </main>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: Pick<PageProps, 'title' | 'subtitle' | 'actions'>) {
  return (
    <header className="mb-6 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold text-balance">{title}</h1>
        {subtitle && <div className="mt-1 space-y-1 text-sm text-gray-600">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </header>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed border-gray-300 px-4 py-10 text-center text-gray-600">
      {children}
    </p>
  );
}
