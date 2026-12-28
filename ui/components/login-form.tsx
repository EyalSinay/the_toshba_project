'use client';

import { signIn } from 'next-auth/react';
import { useAction } from '@/ui/hooks/use-action';
import { ErrorText } from './error-text';

const SIGN_IN_ERRORS: Record<string, string> = {
  AccessDenied: 'ההתחברות עם Google נדחתה. ודאו שכתובת האימייל מאומתת אצל Google',
};

interface LoginFormProps {
  callbackUrl: string;
  /** Error code Auth.js adds to the address when a sign-in fails. */
  errorCode?: string;
}

export function LoginForm({ callbackUrl, errorCode }: LoginFormProps) {
  const { pending, error, run } = useAction();
  const signInError = errorCode && (SIGN_IN_ERRORS[errorCode] ?? 'ההתחברות נכשלה. יש לנסות שוב');

  return (
    <div className="card w-full max-w-sm space-y-6 p-6 sm:p-8">
      <h1 className="text-center text-2xl font-bold">התחברות</h1>
      <ErrorText>{error || signInError}</ErrorText>
      <button
        type="button"
        onClick={() => void run(() => signIn('google', { callbackUrl }))}
        disabled={pending}
        className="btn btn-primary w-full"
      >
        התחברות עם Google
      </button>
      <p className="text-center text-sm text-gray-600">
        בכניסה הראשונה נפתח חשבון, והשם שלך ב-Google יוצג באתר.
      </p>
    </div>
  );
}
