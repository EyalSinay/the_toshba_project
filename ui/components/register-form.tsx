'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { signIn } from 'next-auth/react';
import { api, ApiRequestError, toErrorMessage } from '@/ui/lib/api';
import { AuthCard, AuthField } from './auth-card';
import { ErrorText } from './error-text';

const AFTER_REGISTRATION = '/articles';

function describeError(error: unknown): string {
  const fields = error instanceof ApiRequestError ? error.details?.fields : undefined;
  if (!fields) return toErrorMessage(error);
  return Object.values(fields as Record<string, string[]>)
    .flat()
    .join('. ');
}

export function RegisterForm() {
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { name, email, password } = Object.fromEntries(new FormData(event.currentTarget));
    setError('');
    setPending(true);
    try {
      await api('/api/auth/register', { method: 'POST', body: { name, email, password } });
      const result = await signIn('credentials', { email, password, redirect: false });
      window.location.assign(result?.error ? '/login' : AFTER_REGISTRATION);
    } catch (cause) {
      setError(describeError(cause));
      setPending(false);
    }
  }

  return (
    <AuthCard
      title="הרשמה"
      googleLabel="הרשמה עם Google"
      callbackUrl={AFTER_REGISTRATION}
      footer={
        <>
          כבר יש לך חשבון?{' '}
          <Link href="/login" className="link">
            התחברות
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <AuthField id="name" label="שם" minLength={2} maxLength={80} autoComplete="name" />
        <AuthField id="email" label="אימייל" type="email" dir="ltr" autoComplete="email" />
        <AuthField
          id="password"
          label="סיסמה"
          type="password"
          dir="ltr"
          minLength={8}
          autoComplete="new-password"
          hint="לפחות 8 תווים"
        />
        <ErrorText>{error}</ErrorText>
        <button type="submit" disabled={pending} className="btn btn-primary w-full">
          {pending ? 'נרשם…' : 'הרשמה'}
        </button>
      </form>
    </AuthCard>
  );
}
