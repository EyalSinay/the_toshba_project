interface ErrorTextProps {
  className?: string;
  children?: string;
}

/** Announced by screen readers as soon as the message appears. */
export function ErrorText({ className = '', children }: ErrorTextProps) {
  if (!children) return null;
  return (
    <p role="alert" className={`text-sm text-red-700 ${className}`}>
      {children}
    </p>
  );
}
