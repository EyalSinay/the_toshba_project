import type { InputHTMLAttributes, ReactNode } from 'react';
import { signIn } from 'next-auth/react';

interface AuthCardProps {
  title: string;
  googleLabel: string;
  callbackUrl: string;
  footer: ReactNode;
  children: ReactNode;
}

/** The frame the login and registration forms share. */
export function AuthCard({ title, googleLabel, callbackUrl, footer, children }: AuthCardProps) {
  return (
    <div className="card w-full max-w-sm space-y-6 p-6 sm:p-8">
      <h1 className="text-center text-2xl font-bold">{title}</h1>
      {children}
      <div className="flex items-center gap-3 text-sm text-gray-600">
        <span className="h-px flex-1 bg-gray-200" />
        או
        <span className="h-px flex-1 bg-gray-200" />
      </div>
      <button
        type="button"
        onClick={() => signIn('google', { callbackUrl })}
        className="btn btn-secondary w-full"
      >
        {googleLabel}
      </button>
      <p className="text-center text-sm text-gray-600">{footer}</p>
    </div>
  );
}

interface AuthFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label: string;
  hint?: string;
}

export function AuthField({ id, label, hint, ...input }: AuthFieldProps) {
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <input
        id={id}
        name={id}
        required
        className="field"
        aria-describedby={hint ? `${id}-hint` : undefined}
        {...input}
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-gray-600">
          {hint}
        </p>
      )}
    </div>
  );
}
