'use client';

import { useCallback, useState } from 'react';
import { toErrorMessage } from '@/ui/lib/api';

interface Action {
  pending: boolean;
  error: string;
  setError: (message: string) => void;
  /** Runs one call at a time and resolves to whether it succeeded, whatever it returned. */
  run: (work: () => Promise<unknown>) => Promise<boolean>;
}

/** Pending and error state for something the user triggers. */
export function useAction(): Action {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const run = useCallback(async (work: () => Promise<unknown>) => {
    setError('');
    setPending(true);
    try {
      await work();
      return true;
    } catch (cause) {
      setError(toErrorMessage(cause));
      return false;
    } finally {
      setPending(false);
    }
  }, []);

  return { pending, error, setError, run };
}
