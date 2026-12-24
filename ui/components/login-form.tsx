'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { signIn } from 'next-auth/react';
import { AuthCard, AuthField } from './auth-card';
import { ErrorText } from './error-text';

const WRONG_CREDENTIALS = 'אימייל או סיסמה שגויים';

const SIGN_IN_ERRORS: Record<string, string> = {
  CredentialsSignin: WRONG_CREDENTIALS,
  AccessDenied: 'ההתחברות עם Google נדחתה. ודאו שכתובת האימייל מאומתת אצל Google',
};

interface LoginFormProps {
  callbackUrl: string;
  /** Error code Auth.js adds to the address when a sign-in fails. */
  errorCode?: string;
}

export function LoginForm({ callbackUrl, errorCode }: LoginFormProps) {
  const [error, setError] = useState(
    errorCode ? (SIGN_IN_ERRORS[errorCode] ?? 'ההתחברות נכשלה. יש לנסות שוב') : '',
  );
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError('');
    setPending(true);
    try {
      const result = await signIn('credentials', {
        email: form.get('email'),
        password: form.get('password'),
        redirect: false,
      });
      if (result?.ok && !result.error) {
        // A full load, so the server renders the page for the new session.
        window.location.assign(callbackUrl);
        return;
      }
      setError(WRONG_CREDENTIALS);
    } catch {
      setError('אין חיבור לשרת. יש לנסות שוב');
    }
    setPending(false);
  }

  return (
    <AuthCard
      title="התחברות"
      googleLabel="התחברות עם Google"
      callbackUrl={callbackUrl}
      footer={
        <>
          אין לך חשבון?{' '}
          <Link href="/register" className="link">
            הרשמה
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthField id="email" label="אימייל" type="email" dir="ltr" autoComplete="email" />
        <AuthField
          id="password"
          label="סיסמה"
          type="password"
          dir="ltr"
          autoComplete="current-password"
        />
        <ErrorText>{error}</ErrorText>
        <button type="submit" disabled={pending} className="btn btn-primary w-full">
          {pending ? 'מתחבר…' : 'התחברות'}
        </button>
      </form>
    </AuthCard>
  );
}
