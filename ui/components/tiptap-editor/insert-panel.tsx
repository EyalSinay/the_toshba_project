'use client';

import { X } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { useDismiss } from '@/ui/hooks/use-dismiss';

interface InsertPanelProps {
  title: string;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}

/** The frame of a panel that opens under the toolbar. */
export function InsertPanel({ title, onClose, className = 'w-72', children }: InsertPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  useDismiss(panelRef, true, onClose);

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label={title}
      className={`card absolute z-30 mt-1 max-w-[calc(100vw-2rem)] shadow-lg ${className}`}
    >
      <div className="flex items-center justify-between border-b border-gray-200 px-3 py-2">
        <h2 className="text-sm font-medium">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="סגירה"
          className="px-1 text-gray-600 hover:text-gray-900"
        >
          <X className="size-4" />
        </button>
      </div>
      {children}
    </div>
  );
}
