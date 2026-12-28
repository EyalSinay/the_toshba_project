'use client';

import { useState } from 'react';
import Link from 'next/link';
import { MAX_TOKEN_NAME_LENGTH, type CliLoginRequest } from '@/lib/cli-login-schema';
import { useAction } from '@/ui/hooks/use-action';
import { api } from '@/ui/lib/api';
import { ErrorText } from './error-text';

interface CliLoginFormProps {
  login: CliLoginRequest;
  userName: string;
  suggestedName: string;
}

/** Asks the user to let the program on their computer read the site in their name. */
export function CliLoginForm({ login, userName, suggestedName }: CliLoginFormProps) {
  const [name, setName] = useState(suggestedName || 'המחשב שלי');
  const [approved, setApproved] = useState(false);
  const { pending, error, run } = useAction();

  function approve() {
    void run(async () => {
      const { redirectUrl } = await api<{ redirectUrl: string }>('/api/cli-login', {
        method: 'POST',
        body: { ...login, name },
      });
      setApproved(true);
      window.location.assign(redirectUrl);
    });
  }

  if (approved) {
    return (
      <p className="alert-success" role="status">
        החיבור אושר. אפשר לחזור לחלון שבו הופעלה הפקודה.
      </p>
    );
  }

  return (
    <form
      className="card space-y-4 p-6"
      onSubmit={(event) => {
        event.preventDefault();
        approve();
      }}
    >
      <p>
        תוכנה במחשב הזה מבקשת לקרוא מהאתר בשם <strong>{userName}</strong>. היא תוכל להוריד את התוכן
        הציבורי, את הטיוטות והדעות שלך ואת מה ששותף איתך. היא לא תוכל לשנות דבר.
      </p>
      <p className="alert-warning">
        יש לאשר רק אם הפעלת עכשיו בעצמך את הפקודה <code dir="ltr">toshba login</code>.
      </p>
      <label className="block">
        <span className="field-label">שם לזיהוי המחשב</span>
        <input
          type="text"
          className="field"
          required
          maxLength={MAX_TOKEN_NAME_LENGTH}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <div className="flex items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={pending || name.trim() === ''}>
          {pending ? 'רק רגע…' : 'אישור החיבור'}
        </button>
        <Link href="/articles" className="btn btn-secondary">
          ביטול
        </Link>
      </div>
      <ErrorText>{error}</ErrorText>
    </form>
  );
}
