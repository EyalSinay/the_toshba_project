import { X } from 'lucide-react';

interface RemoveButtonProps {
  /** What is removed, for screen readers. */
  name: string;
  onClick: () => void;
}

/** The small button that takes one entry off a list. */
export function RemoveButton({ name, onClick }: RemoveButtonProps) {
  return (
    <button
      type="button"
      className="inline-flex shrink-0 p-0.5 align-middle text-gray-600 hover:text-red-700"
      aria-label={`הסרת ${name}`}
      onClick={onClick}
    >
      <X className="size-3.5" />
    </button>
  );
}
