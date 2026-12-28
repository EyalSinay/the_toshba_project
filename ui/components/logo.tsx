/** A page of Talmud: a text with its commentaries around it. The same drawing is in app/icon.svg. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className={className}>
      <rect width="64" height="64" rx="14" className="fill-blue-600" />
      <g className="fill-blue-200">
        <path d="M34 12h15a3 3 0 0 1 3 3v34a3 3 0 0 1-3 3h-5V20H34z" />
        <path d="M30 12H15a3 3 0 0 0-3 3v34a3 3 0 0 0 3 3h5V20h10z" />
      </g>
      <rect x="24" y="24" width="16" height="28" rx="2" className="fill-white" />
    </svg>
  );
}
